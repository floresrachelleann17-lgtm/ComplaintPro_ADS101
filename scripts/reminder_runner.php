<?php

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Access denied');
}

require_once __DIR__ . '/../config.php';

try {

    $rows = $pdo->query(
        "SELECT
            complaint_id,
            tracking_code,
            created_by,
            assigned_officer_id,
            requires_hearing,
            hearing_date,
            requires_settlement,
            settlement_date
         FROM complaints
         WHERE status NOT IN ('Resolved', 'Dismissed')
         AND (
            (requires_hearing = 1 AND hearing_date > NOW())
            OR
            (requires_settlement = 1 AND settlement_date > NOW())
         )"
    )->fetchAll();

    $created = 0;

    foreach ($rows as $c) {

        $schedules = [];

        if (
            $c['requires_hearing']
            && !empty($c['hearing_date'])
        ) {
            $schedules['Hearing'] = $c['hearing_date'];
        }

        if (
            $c['requires_settlement']
            && !empty($c['settlement_date'])
        ) {
            $schedules['Mediation'] = $c['settlement_date'];
        }

        foreach ($schedules as $scheduleType => $scheduleDate) {

            $timestamp = strtotime($scheduleDate);

            $minutes = ($timestamp - time()) / 60;

            if ($minutes <= 0) {
                continue;
            }

            $types = [];

            /*
            |-----------------------------------------
            | REMINDER INTERVALS
            |-----------------------------------------
            */

            if (
                $minutes <= 4320
                && date('Y-m-d', $timestamp) !== date('Y-m-d')
            ) {
                $types[] = '3 days';
            }

            if (
                date('Y-m-d', $timestamp) === date('Y-m-d')
            ) {
                $types[] = 'same day';
            }

            if ($minutes <= 60) {
                $types[] = '1 hour';
            }

            if (empty($types)) {
                continue;
            }

            /*
            |-----------------------------------------
            | ACTIVE RECIPIENTS
            |-----------------------------------------
            */

            $stmt = $pdo->prepare(
    "SELECT u.user_id
     FROM users u
     INNER JOIN roles r
        ON r.role_id = u.role_id
     WHERE u.is_active = 1
     AND u.deleted_at IS NULL
     AND (
         r.role_name IN ('Admin', 'Secretary')
         OR (
             r.role_name = 'Officer'
             AND u.user_id = ?
         )
     )"
);

$stmt->execute([
    (int) $c['assigned_officer_id']
]);

$users = $stmt->fetchAll(PDO::FETCH_COLUMN);

$stmt->closeCursor();

            foreach ($users as $userId) {

                foreach ($types as $type) {

                    /*
                    |-----------------------------------------
                    | UNIQUE REMINDER KEY
                    |-----------------------------------------
                    */

                    $key = hash(
                        'sha256',
                        implode('|', [
                            $c['complaint_id'],
                            $userId,
                            $scheduleType,
                            $scheduleDate,
                            $type
                        ])
                    );

                    $pdo->beginTransaction();

                    try {

                        $stmt = $pdo->prepare(
                            'INSERT IGNORE INTO hearing_reminders
                            (
                                complaint_id,
                                user_id,
                                reminder_type,
                                reminder_key
                            )
                            VALUES (?, ?, ?, ?)'
                        );

                        $stmt->execute([
                            $c['complaint_id'],
                            $userId,
                            $type,
                            $key
                        ]);

                        if ($stmt->rowCount() === 1) {

                            $formattedDate = date(
                                'F j, Y - g:i A',
                                $timestamp
                            );

                            $trackingCode = $c['tracking_code'];

                            /*
                            |-----------------------------------------
                            | NOTIFICATION MESSAGE
                            |-----------------------------------------
                            */

                            if ($type === '3 days') {

                                $message =
                                    "$scheduleType reminder: "
                                    . "$trackingCode is scheduled "
                                    . "within 3 days, on "
                                    . "$formattedDate.";

                            } elseif ($type === 'same day') {

                                $message =
                                    "$scheduleType reminder: "
                                    . "$trackingCode is scheduled "
                                    . "today at "
                                    . date('g:i A', $timestamp)
                                    . ".";

                            } else {

                                $message =
                                    "ALARM: $scheduleType for "
                                    . "$trackingCode is scheduled "
                                    . "within 1 hour, at "
                                    . "$formattedDate.";
                            }

                            /*
                            |-----------------------------------------
                            | CREATE NOTIFICATION
                            |-----------------------------------------
                            */

                            $stmt = $pdo->prepare(
                                'CALL sp_create_notification(?, ?, ?)'
                            );

                            $stmt->execute([
                                $userId,
                                $message,
                                'complaint:' . $c['complaint_id']
                            ]);

                            $stmt->closeCursor();

                            $created++;
                        }

                        $pdo->commit();

                    } catch (Throwable $e) {

                        if ($pdo->inTransaction()) {
                            $pdo->rollBack();
                        }

                        throw $e;
                    }
                }
            }
        }
    }

    echo "Reminder check complete.\n";
    echo "New notifications: $created\n";

} catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    echo "Reminder error: " . $e->getMessage() . "\n";

    exit(1);
}