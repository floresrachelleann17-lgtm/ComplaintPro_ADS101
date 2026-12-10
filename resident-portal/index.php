<?php

require_once __DIR__ . '/../config.php';

header('Cache-Control: no-store');


/* =========================================
   DATE FORMATTING
========================================= */

function trackingDate($value): string
{
    if (empty($value)) {
        return 'Not available';
    }

    $timestamp = strtotime($value);

    return $timestamp === false
        ? 'Not available'
        : date('F j, Y - g:i A', $timestamp);
}


function scheduleLabel($value, $status): string
{
    if (empty($value)) {
        return 'Not scheduled';
    }

    if (in_array($status, ['Resolved', 'Dismissed'], true)) {
        return 'Historical schedule';
    }

    return strtotime($value) < time()
        ? 'Past schedule'
        : 'Upcoming schedule';
}


/* =========================================
   TRACK COMPLAINT
========================================= */

$result = null;
$code = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    $code = strtoupper(
        trim($_POST['tracking_code'] ?? '')
    );

    $sql = "
        SELECT
            c.tracking_code,
            c.title,
            c.status,
            c.created_at,
            c.updated_at,
            c.hearing_date,
            c.settlement_date,

            CASE
                WHEN c.status IN ('Resolved', 'Dismissed')
                THEN COALESCE(
                    u.full_name,
                    (
                        SELECT previous_user.full_name
                        FROM complaint_assignments ca
                        JOIN users previous_user
                            ON previous_user.user_id = ca.officer_id
                        WHERE ca.complaint_id = c.complaint_id
                        ORDER BY ca.assigned_at DESC,
                                 ca.assignment_id DESC
                        LIMIT 1
                    )
                )
                ELSE u.full_name
            END AS officer_name,

            (
                SELECT MAX(ct.changed_at)
                FROM complaint_timeline ct
                WHERE ct.complaint_id = c.complaint_id
                AND ct.status = 'Resolved'
            ) AS resolved_at

        FROM complaints c

        LEFT JOIN users u
            ON u.user_id = c.assigned_officer_id

        WHERE c.tracking_code = ?
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([$code]);

    $result = $stmt->fetch();
}

?>

<!doctype html>
<html lang="en">

<head>

    <meta charset="utf-8">

    <meta name="viewport"
          content="width=device-width, initial-scale=1">

    <title>Track Complaint | ComplaintPro</title>

    <link rel="icon"
          type="image/jpeg"
          href="../images/logo.jpg?v=3">

    <link rel="stylesheet"
          href="../assets/app.css">

    <style>

        /* =========================================
           PAGE BACKGROUND
        ========================================= */

        body.portal {
            margin: 0;
            box-sizing: border-box;

            min-height: 100vh;
            height: auto;

            display: flex;
            align-items: center;
            justify-content: center;

            padding: 20px;

            background:
                linear-gradient(
                    rgba(15, 35, 22, 0.45),
                    rgba(15, 35, 22, 0.45)
                ),
                url('../images/background.jpg');

            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
            background-attachment: fixed;

            font-family: Arial, sans-serif;
        }


        /* =========================================
           COMPACT TRACKING CARD
        ========================================= */

        body.portal .tracking-card {
            width: 100%;
            max-width: 380px;

            box-sizing: border-box;

            margin: auto;
            padding: 24px 28px;

            background: rgba(255, 255, 255, 0.97);

            border: 1px solid rgba(255, 255, 255, 0.5);
            border-radius: 14px;

            box-shadow:
                0 12px 35px rgba(0, 0, 0, 0.22);
        }


        /* WIDER CARD WHEN RESULTS APPEAR */

        body.portal .tracking-card.has-result {
            max-width: 460px;
        }


        /* =========================================
           LOGO AND BRAND
        ========================================= */

        .tracking-header {
            text-align: center;
            margin-bottom: 16px;
        }

        .tracking-logo {
            display: block;

            width: 75px;
            height: 75px;

            object-fit: contain;
            border-radius: 50%;

            margin: 0 auto 10px;
        }

        body.portal .tracking-brand {
            font-size: 28px;
            font-weight: 700;

            color: #205a39;

            letter-spacing: -0.5px;

            margin: 0 0 6px;
        }

        .tracking-brand span {
            color: #70a55b;
        }

        body.portal .tracking-subtitle {
            font-size: 13px;
            line-height: 1.4;

            color: #64748b;

            margin: 0;
        }


        /* =========================================
           TRACKING FORM
        ========================================= */

        .tracking-heading {
            font-size: 19px;
            font-weight: 600;

            color: #205a39;

            margin: 0 0 8px;
        }

        body.portal .tracking-description {
            font-size: 13px;
            line-height: 1.5;

            color: #64748b;

            margin: 0 0 14px;
        }

        .tracking-form label {
            display: block;

            color: #334155;

            font-size: 13px;
            font-weight: 600;
        }

        body.portal .tracking-form input {
            width: 100%;
            height: 38px;

            box-sizing: border-box;

            margin-top: 5px;
            padding: 8px 10px;

            border: 1px solid #cbd5e1;
            border-radius: 7px;

            background: #f8fafc;
            color: #1e293b;

            font-size: 13px;

            text-transform: uppercase;

            outline: none;

            transition:
                border-color 0.2s,
                box-shadow 0.2s;
        }

        body.portal .tracking-form input:focus {
            border-color: #70a55b;

            box-shadow:
                0 0 0 3px rgba(112, 165, 91, 0.15);
        }

        body.portal .tracking-form .btn {
            display: block;

            width: 100%;
            height: 40px;

            margin-top: 14px;

            border: none;
            border-radius: 7px;

            background: #205a39;
            color: #ffffff;

            font-size: 13px;
            font-weight: 600;

            cursor: pointer;

            transition: background 0.2s;
        }

        body.portal .tracking-form .btn:hover {
            background: #17472c;
        }


        /* =========================================
           COMPLAINT RESULTS
        ========================================= */

        .tracking-result {
            border: 1px solid #dbe5dd;
            border-radius: 8px;

            overflow: hidden;

            margin-top: 16px;
        }

        .tracking-result-heading {
            background: #edf4ee;
            color: #205a39;

            font-size: 13px;
            font-weight: 600;

            padding: 10px 12px;

            border-bottom: 1px solid #dbe5dd;
        }

        .tracking-result-body {
            padding: 2px 12px;
        }

        .tracking-row {
            padding: 10px 0;

            border-bottom: 1px solid #e5e7eb;
        }

        .tracking-row:last-child {
            border-bottom: none;
        }

        .tracking-label {
            display: block;

            font-size: 11px;

            color: #64748b;

            margin-bottom: 5px;
        }

        .tracking-value {
            font-size: 13px;
            font-weight: 600;

            color: #1f2937;

            line-height: 1.5;
            overflow-wrap: anywhere;
        }

        .tracking-grid {
            display: grid;

            grid-template-columns:
                repeat(2, minmax(0, 1fr));

            gap: 12px;
        }


        /* =========================================
           STATUS BADGES
        ========================================= */

        .tracking-status {
            display: inline-block;

            padding: 5px 9px;

            border-radius: 20px;

            font-size: 11px;
            font-weight: 600;

            line-height: 1.4;
        }

        .status-pending {
            background: #fef3c7;
            color: #92400e;
        }

        .status-under-review {
            background: #dbeafe;
            color: #1e40af;
        }

        .status-scheduled-for-hearing {
            background: #ede9fe;
            color: #6d28d9;
        }

        .status-under-mediation {
            background: #ffedd5;
            color: #9a3412;
        }

        .status-resolved {
            background: #dcfce7;
            color: #166534;
        }

        .status-dismissed {
            background: #f3f4f6;
            color: #4b5563;
        }


        /* =========================================
           SCHEDULE INFORMATION
        ========================================= */

        .schedule-note {
            display: block;

            font-size: 11px;

            color: #64748b;

            margin-top: 5px;
        }

        .schedule-upcoming {
            color: #166534;
        }


        /* =========================================
           ERROR MESSAGE
        ========================================= */

        .tracking-error {
            margin-top: 14px;
            padding: 12px;

            background: #fef2f2;
            color: #b91c1c;

            border: 1px solid #fecaca;
            border-radius: 7px;

            font-size: 12px;
            line-height: 1.5;
        }


        /* =========================================
           FOOTER
        ========================================= */

        body.portal .tracking-back {
            text-align: center;

            margin: 16px 0 0;
            padding-top: 14px;

            border-top: 1px solid #e2e8f0;
        }

        .tracking-back a {
            color: #205a39;

            font-size: 13px;
            font-weight: 600;

            text-decoration: none;
        }

        .tracking-back a:hover {
            color: #70a55b;
            text-decoration: underline;
        }

        .tracking-divider {
            border: 0;
            border-top: 1px solid #e2e8f0;

            margin: 16px 0;
        }


        /* =========================================
           MOBILE RESPONSIVE
        ========================================= */

        @media (max-width: 480px) {

            body.portal {
                padding: 16px;

                background-attachment: scroll;
            }

            body.portal .tracking-card {
                padding: 22px;
            }

            .tracking-logo {
                width: 65px;
                height: 65px;
            }

            body.portal .tracking-brand {
                font-size: 26px;
            }

            .tracking-grid {
                grid-template-columns: 1fr;
                gap: 10px;
            }

        }

    </style>

</head>


<body class="portal">

    <div class="login-card tracking-card <?= $result ? 'has-result' : '' ?>">

        <!-- LOGO AND BRAND -->

        <div class="tracking-header">

            <img
                src="../images/logo.jpg"
                alt="Barangay Kingking Logo"
                class="tracking-logo"
            >

            <h1 class="tracking-brand">
                Complaint<span>Pro</span>
            </h1>

            <p class="tracking-subtitle">
                Barangay Kingking<br>
                Complaint Management System
            </p>

        </div>

        <hr class="tracking-divider">


        <!-- TRACKING FORM -->

        <h2 class="tracking-heading">
            Track Complaint
        </h2>

        <p class="tracking-description">
            Enter your tracking code to view your
            complaint status, assigned officer,
            and scheduled hearing or settlement.
        </p>

        <form method="post" class="tracking-form">

            <label for="tracking_code">

                Tracking Code

                <input
                    id="tracking_code"
                    type="text"
                    name="tracking_code"
                    placeholder="CP-2026-000001"
                    value="<?= h($code) ?>"
                    autocomplete="off"
                    maxlength="30"
                    required
                >

            </label>

            <button type="submit" class="btn">
                Track Complaint
            </button>

        </form>


        <!-- TRACKING RESULT -->

        <?php if ($code !== ''): ?>

            <?php if ($result): ?>

                <?php

                $statusClass = strtolower(
                    str_replace(' ', '-', $result['status'])
                );

                $isClosed = in_array(
                    $result['status'],
                    ['Resolved', 'Dismissed'],
                    true
                );

                ?>


                <!-- COMPLAINT SUMMARY -->

                <section class="tracking-result">

                    <div class="tracking-result-heading">
                        Complaint Summary
                    </div>

                    <div class="tracking-result-body">

                        <div class="tracking-row tracking-grid">

                            <div>

                                <span class="tracking-label">
                                    Tracking Code
                                </span>

                                <div class="tracking-value">
                                    <?= h($result['tracking_code']) ?>
                                </div>

                            </div>

                            <div>

                                <span class="tracking-label">
                                    Current Status
                                </span>

                                <span class="tracking-status status-<?= h($statusClass) ?>">
                                    <?= h($result['status']) ?>
                                </span>

                            </div>

                        </div>


                        <div class="tracking-row">

                            <span class="tracking-label">
                                Complaint Title
                            </span>

                            <div class="tracking-value">
                                <?= h($result['title']) ?>
                            </div>

                        </div>


                        <div class="tracking-row tracking-grid">

                            <div>

                                <span class="tracking-label">
                                    Date Filed
                                </span>

                                <div class="tracking-value">
                                    <?= h(trackingDate($result['created_at'])) ?>
                                </div>

                            </div>

                            <div>

                                <span class="tracking-label">
                                    Last Updated
                                </span>

                                <div class="tracking-value">
                                    <?= h(trackingDate($result['updated_at'])) ?>
                                </div>

                            </div>

                        </div>


                        <div class="tracking-row">

                            <span class="tracking-label">

                                <?= $isClosed
                                    ? 'Handling Officer'
                                    : 'Assigned Officer' ?>

                            </span>

                            <div class="tracking-value">

                                <?= h(
                                    $result['officer_name']
                                    ?? ($isClosed
                                        ? 'No officer recorded'
                                        : 'Not yet assigned')
                                ) ?>

                            </div>

                        </div>


                        <?php if (
                            $result['status'] === 'Resolved' &&
                            !empty($result['resolved_at'])
                        ): ?>

                            <div class="tracking-row">

                                <span class="tracking-label">
                                    Date Resolved
                                </span>

                                <div class="tracking-value">
                                    <?= h(trackingDate($result['resolved_at'])) ?>
                                </div>

                            </div>

                        <?php endif; ?>

                    </div>

                </section>


                <!-- HEARING AND SETTLEMENT SCHEDULE -->

                <section class="tracking-result">

                    <div class="tracking-result-heading">
                        Hearing &amp; Settlement Schedule
                    </div>

                    <div class="tracking-result-body">

                        <?php

                        $schedules = [
                            'Hearing' =>
                                $result['hearing_date'],

                            'Amicable Settlement / Mediation' =>
                                $result['settlement_date']
                        ];

                        ?>

                        <?php foreach ($schedules as $label => $value): ?>

                            <?php

                            $note = scheduleLabel(
                                $value,
                                $result['status']
                            );

                            ?>

                            <div class="tracking-row">

                                <span class="tracking-label">
                                    <?= h($label) ?>
                                </span>

                                <div class="tracking-value">

                                    <?= h(
                                        $value
                                            ? trackingDate($value)
                                            : 'Not scheduled'
                                    ) ?>

                                </div>

                                <?php if ($value): ?>

                                    <span class="schedule-note <?= $note === 'Upcoming schedule' ? 'schedule-upcoming' : '' ?>">

                                        <?= h($note) ?>

                                    </span>

                                <?php endif; ?>

                            </div>

                        <?php endforeach; ?>

                    </div>

                </section>


            <?php else: ?>

                <div class="tracking-error">

                    <strong>Complaint not found.</strong>

                    <br>

                    Please check the tracking code
                    and try again.

                </div>

            <?php endif; ?>

        <?php endif; ?>


        <!-- BACK TO STAFF LOGIN -->

        <p class="tracking-back">

            <a href="../login/login.php">
                &larr; Back to Staff Login
            </a>

        </p>

    </div>

</body>
</html>