<?php

require_once __DIR__ . '/auth.php';

require_login();

header('Content-Type: application/json; charset=utf-8');


/*
|--------------------------------------------------------------------------
| HELPER FUNCTIONS
|--------------------------------------------------------------------------
*/

function out($data, $statusCode = 200)
{
    http_response_code($statusCode);
    echo json_encode($data);
    exit;
}


function data()
{
    $json = json_decode(file_get_contents('php://input'), true);

    return $json ?: $_POST;
}


function uid()
{
    return (int) user()['user_id'];
}


function deny($message = 'Access denied')
{
    out([
        'error' => $message
    ], 403);
}

function validate_phone_number($number, $label = 'Contact number')
{
    if (
        $number === null ||
        $number === ''
    ) {
        return;
    }

    if (!preg_match('/^[0-9]{11}$/', (string) $number)) {
        throw new Exception(
            "$label must contain exactly 11 digits."
        );
    }
}


function audit($pdo, $action, $module, $reference = '', $details = [])
{
    $stmt = $pdo->prepare(
        'INSERT INTO audit_trail
        (user_id, action, module_name, record_ref, details)
        VALUES (?, ?, ?, ?, ?)'
    );

    $stmt->execute([
        uid(),
        $action,
        $module,
        $reference,
        json_encode($details)
    ]);
}


/*
|--------------------------------------------------------------------------
| AUDIT CHANGE DETECTION HELPERS
|--------------------------------------------------------------------------
*/

function audit_complaint_snapshot($pdo, $complaintId)
{
    $stmt = $pdo->prepare(
        'SELECT
            c.title,
            c.category_id,
            c.status,
            c.assigned_officer_id,
            c.description_enc,
            c.description_iv,
            c.has_respondent,
            c.respondent_name,
            c.respondent_contact_no,
            c.respondent_address,
            c.requires_hearing,
            c.hearing_date,
            c.requires_settlement,
            c.settlement_date,
            r.full_name AS resident_name,
            r.contact_no AS resident_contact,
            r.address AS resident_address,
            u.full_name AS officer_name,
            cc.category_name
        FROM complaints c
        JOIN residents r
            ON r.resident_id = c.resident_id
        LEFT JOIN users u
            ON u.user_id = c.assigned_officer_id
        LEFT JOIN complaint_categories cc
    ON cc.category_id = c.category_id
        WHERE c.complaint_id = ?
        FOR UPDATE'
    );

    $stmt->execute([$complaintId]);

    $record = $stmt->fetch();

    $stmt->closeCursor();

    if (!$record) {
        throw new Exception('Complaint not found');
    }

    $record['description'] = dec(
        $record['description_enc'],
        $record['description_iv']
    );

    unset(
        $record['description_enc'],
        $record['description_iv']
    );

    return $record;
}


function audit_normalize_value($value)
{
    if ($value === null || $value === '') {
        return null;
    }

    return (string) $value;
}


function audit_complaint_changes($before, $after)
{
    $changes = [];

    /*
    |--------------------------------------------------------------------------
    | NON-SENSITIVE FIELDS
    |--------------------------------------------------------------------------
    */

    $fields = [
        'title' => 'Title',
        'status' => 'Status',
        'category_id' => 'Category',
        'assigned_officer_id' => 'Assigned Officer',
        'has_respondent' => 'Has Respondent',
        'requires_hearing' => 'Requires Hearing',
        'hearing_date' => 'Hearing Date',
        'requires_settlement' => 'Requires Mediation',
        'settlement_date' => 'Mediation Date'
    ];

    foreach ($fields as $field => $label) {

        $old = audit_normalize_value(
            $before[$field] ?? null
        );

        $new = audit_normalize_value(
            $after[$field] ?? null
        );

        if ($old === $new) {
            continue;
        }

        if ($field === 'assigned_officer_id') {

            $old = $before['officer_name']
                ?? 'Unassigned';

            $new = $after['officer_name']
                ?? 'Unassigned';

        } elseif ($field === 'category_id') {

            $old = $before['category_name']
                ?? 'Not specified';

            $new = $after['category_name']
                ?? 'Not specified';

        } elseif (in_array($field, [
            'has_respondent',
            'requires_hearing',
            'requires_settlement'
        ], true)) {

            $old = (int) $old === 1
                ? 'Yes'
                : 'No';

            $new = (int) $new === 1
                ? 'Yes'
                : 'No';
        }

        $changes[$field] = [
            'label' => $label,
            'old' => $old,
            'new' => $new
        ];
    }


    /*
    |--------------------------------------------------------------------------
    | SENSITIVE FIELDS
    |--------------------------------------------------------------------------
    |
    | Record that information changed without
    | storing its actual contents in the audit log.
    |
    */

    $sensitiveFields = [
        'description' => 'Complaint Description',
        'resident_name' => 'Complainant Name',
        'resident_contact' => 'Complainant Contact Number',
        'resident_address' => 'Complainant Address',
        'respondent_name' => 'Respondent Name',
        'respondent_contact_no' => 'Respondent Contact Number',
        'respondent_address' => 'Respondent Address'
    ];

    foreach ($sensitiveFields as $field => $label) {

        $old = audit_normalize_value(
            $before[$field] ?? null
        );

        $new = audit_normalize_value(
            $after[$field] ?? null
        );

        if ($old !== $new) {

            $changes[$field] = [
                'label' => $label,
                'modified' => true
            ];
        }
    }

    return $changes;
}

function notice($pdo, $userId, $message, $link = '')
{
    $stmt = $pdo->prepare(
        'CALL sp_create_notification(?,?,?)'
    );

    $stmt->execute([
        $userId,
        $message,
        $link
    ]);
}


/*
|--------------------------------------------------------------------------
| DATE VALIDATION
|--------------------------------------------------------------------------
|
| Past dates are not allowed.
| Today and future dates are allowed.
|
*/

function future($value, $label)
{
    if (!$value) {
        return;
    }

    $selectedDate = date('Y-m-d', strtotime($value));
    $today = date('Y-m-d');

    if ($selectedDate < $today) {
        throw new Exception(
            "Past $label is not allowed"
        );
    }
}


/*
|--------------------------------------------------------------------------
| COMPLAINT CHANGE NORMALIZATION
|--------------------------------------------------------------------------
*/

function normalize_complaint_changes($data)
{
    $allowed = [
        'title',
        'category_id',
        'description',

        'has_respondent',
        'respondent_name',
        'respondent_contact_no',
        'respondent_address',

        'status',

        'requires_hearing',
        'hearing_date',

        'requires_settlement',
        'settlement_date',

        'assigned_officer_id'
    ];


    $changes = array_intersect_key(
        $data,
        array_flip($allowed)
    );


    $statuses = [
        'Pending',
        'Under Review',
        'Scheduled for Hearing',
        'Under Mediation',
        'Resolved',
        'Dismissed'
    ];


    if (
        isset($changes['status']) &&
        !in_array(
            $changes['status'],
            $statuses,
            true
        )
    ) {
        throw new Exception('Invalid status');
    }


    foreach (
        [
            'has_respondent',
            'requires_hearing',
            'requires_settlement'
        ]
        as $key
    ) {
        if (isset($changes[$key])) {
            $changes[$key] =
                !empty($changes[$key])
                ? 1
                : 0;
        }
    }


    /*
    |--------------------------------------------------------------------------
    | AUTOMATIC FLAGS BASED ON STATUS
    |--------------------------------------------------------------------------
    */

    if (
        isset($changes['status']) &&
        $changes['status'] ===
        'Scheduled for Hearing'
    ) {
        $changes['requires_hearing'] = 1;
    }


    if (
        isset($changes['status']) &&
        $changes['status'] ===
        'Under Mediation'
    ) {
        $changes['requires_settlement'] = 1;
    }


    /*
    |--------------------------------------------------------------------------
    | HEARING VALIDATION
    |--------------------------------------------------------------------------
    */

    if (
        !empty($changes['requires_hearing']) &&
        trim(
            (string) (
                $changes['hearing_date']
                ?? ''
            )
        ) === ''
    ) {
        throw new Exception(
            'Hearing date is required when the complaint requires a hearing'
        );
    }


    /*
    |--------------------------------------------------------------------------
    | MEDIATION VALIDATION
    |--------------------------------------------------------------------------
    */

    if (
        !empty($changes['requires_settlement']) &&
        trim(
            (string) (
                $changes['settlement_date']
                ?? ''
            )
        ) === ''
    ) {
        throw new Exception(
            'Settlement/mediation date is required when mediation is required'
        );
    }

if (!empty($changes['has_respondent'])) {
    validate_phone_number(
        $changes['respondent_contact_no'] ?? null,
        'Respondent contact number'
    );
}


    /*
    |--------------------------------------------------------------------------
    | REMOVE RESPONDENT DATA
    |--------------------------------------------------------------------------
    */


    if (
        isset($changes['has_respondent']) &&
        !$changes['has_respondent']
    ) {
        $changes['respondent_name'] = null;

        $changes['respondent_contact_no'] = null;

        $changes['respondent_address'] = null;
    }


    /*
    |--------------------------------------------------------------------------
    | REMOVE HEARING DATE
    |--------------------------------------------------------------------------
    */

    if (
        isset($changes['requires_hearing']) &&
        !$changes['requires_hearing']
    ) {
        $changes['hearing_date'] = null;
    }


    /*
    |--------------------------------------------------------------------------
    | REMOVE MEDIATION DATE
    |--------------------------------------------------------------------------
    */

    if (
        isset($changes['requires_settlement']) &&
        !$changes['requires_settlement']
    ) {
        $changes['settlement_date'] = null;
    }


    return $changes;
}


/*
|--------------------------------------------------------------------------
| APPLY COMPLAINT CHANGES
|--------------------------------------------------------------------------
|
| Used by Admin and when Admin approves a request.
|
*/

function apply_complaint_changes(
    $pdo,
    $complaintId,
    $changes,
    $actorId,
    $adminDirectUpdate = false
) {
    $resident =
        $changes['resident']
        ?? null;

    unset($changes['resident']);


    $changes =
        normalize_complaint_changes(
            $changes
        );


    $stmt = $pdo->prepare(
        'SELECT
            complaint_id,
            tracking_code,
            resident_id,
            assigned_officer_id,
            hearing_date,
            settlement_date
        FROM complaints
        WHERE complaint_id = ?
        FOR UPDATE'
    );

    $stmt->execute([
        $complaintId
    ]);

    $current = $stmt->fetch();


    if (!$current) {
        throw new Exception(
            'Complaint not found'
        );
    }


    /*
    |--------------------------------------------------------------------------
    | ENCRYPT DESCRIPTION
    |--------------------------------------------------------------------------
    */

    if (
        isset($changes['description'])
    ) {
        [
            $encrypted,
            $iv
        ] = enc(
            $changes['description']
        );


        unset(
            $changes['description']
        );


        $changes['description_enc'] =
            $encrypted;

        $changes['description_iv'] =
            $iv;
    }


  /*
|--------------------------------------------------------------------------
| VALIDATE OFFICER
|--------------------------------------------------------------------------
*/

if (
    array_key_exists(
        'assigned_officer_id',
        $changes
    )
) {

    $selectedOfficer = $changes['assigned_officer_id'];

    if (
        $selectedOfficer === ''
        || $selectedOfficer === null
    ) {

        $changes['assigned_officer_id'] = null;

    } else {

        $officerId = (int) $selectedOfficer;

        $stmt = $pdo->prepare(
            "SELECT u.user_id
             FROM users u
             INNER JOIN roles r
                ON r.role_id = u.role_id
             WHERE u.user_id = ?
             AND r.role_name = 'Officer'
             AND u.is_active = 1
             AND u.deleted_at IS NULL
             FOR UPDATE"
        );

        $stmt->execute([$officerId]);

        $validOfficer = $stmt->fetchColumn();

        $stmt->closeCursor();

        if ($validOfficer === false) {

            throw new Exception(
                'Please select a valid and active officer.'
            );
        }

        $changes['assigned_officer_id'] = $officerId;
    }
}

 /*
|--------------------------------------------------------------------------
| VALIDATE DATES
|--------------------------------------------------------------------------
*/

foreach ([
    'hearing_date' => 'hearing date',
    'settlement_date' => 'settlement date'
] as $column => $label) {

    if (!array_key_exists($column, $changes)) {
        continue;
    }

    $newDate = $changes[$column] ?? null;
    $oldDate = $current[$column] ?? null;

    if ($adminDirectUpdate && $newDate && $oldDate) {

        $newFormatted = date(
            'Y-m-d H:i',
            strtotime($newDate)
        );

        $oldFormatted = date(
            'Y-m-d H:i',
            strtotime($oldDate)
        );

        if ($newFormatted === $oldFormatted) {

            // Preserve the original database date,
            // including its seconds.
            $changes[$column] = $oldDate;

            continue;
        }
    }

    future($newDate, $label);
}


    $newOfficer = array_key_exists(
    'assigned_officer_id',
    $changes
)
    ? $changes['assigned_officer_id']
    : $current['assigned_officer_id'];


    /*
    |--------------------------------------------------------------------------
    | UPDATE COMPLAINT
    |--------------------------------------------------------------------------
    */

    $sets = [];

    $values = [];


    foreach (
        $changes
        as $column => $value
    ) {
        $sets[] =
            "$column = ?";


        $values[] =
            $value === ''
            ? null
            : $value;
    }


    if (!empty($sets)) {
        $values[] =
            $complaintId;


        $stmt =
            $pdo->prepare(
                'UPDATE complaints SET ' .
                implode(
                    ', ',
                    $sets
                ) .
                ' WHERE complaint_id = ?'
            );


        $stmt->execute(
            $values
        );
    }


    /*
    |--------------------------------------------------------------------------
    | UPDATE RESIDENT
    |--------------------------------------------------------------------------
    */

    if (is_array($resident)) {

        $residentData =
            array_intersect_key(
                $resident,
                array_flip([
                    'full_name',
                    'contact_no',
                    'address'
                ])
            );


        if (
            trim(
                (string) (
                    $residentData[
                        'full_name'
                    ]
                    ?? ''
                )
            ) === ''
        ) {
            throw new Exception(
                'Complainant name is required'
            );
        }


        if (
            trim(
                (string) (
                    $residentData[
                        'address'
                    ]
                    ?? ''
                )
            ) === ''
        ) {
            throw new Exception(
                'Complainant address is required'
            );
        }

        validate_phone_number(
    $residentData['contact_no'] ?? null,
    'Complainant contact number'
);

        $stmt =
            $pdo->prepare(
                'UPDATE residents
                 SET
                    full_name = ?,
                    contact_no = ?,
                    address = ?
                 WHERE resident_id = ?'
            );


        $stmt->execute([
            $residentData['full_name'],
            $residentData[
                'contact_no'
            ] ?? null,
            $residentData['address'],
            $current['resident_id']
        ]);
    }


    /*
    |--------------------------------------------------------------------------
    | OFFICER ASSIGNMENT
    |--------------------------------------------------------------------------
    */

    if (
        array_key_exists(
            'assigned_officer_id',
            $changes
        ) &&
        (int) ($newOfficer ?? 0) !==
        (int) (
            $current[
                'assigned_officer_id'
            ]
            ?? 0
        )
    ) {

        $stmt =
            $pdo->prepare(
                'UPDATE complaint_assignments
                 SET
                    active = 0,
                    ended_at = NOW()
                 WHERE complaint_id = ?
                 AND active = 1'
            );


        $stmt->execute([
            $complaintId
        ]);


        if ($newOfficer) {

            $stmt =
                $pdo->prepare(
                    'INSERT INTO complaint_assignments
                    (
                        complaint_id,
                        officer_id,
                        assigned_by
                    )
                    VALUES (?, ?, ?)'
                );


            $stmt->execute([
                $complaintId,
                $newOfficer,
                $actorId
            ]);


            notice(
    $pdo,
    $newOfficer,
    "You were assigned complaint {$current['tracking_code']}",
    'complaint:' . $complaintId
);
        }
    }


    return $current[
        'tracking_code'
    ];
}


/*
|--------------------------------------------------------------------------
| GENERATE COMPLAINT STATE HASH
|--------------------------------------------------------------------------
*/

function complaint_state_hash(
    PDO $pdo,
    int $complaintId
): string {

    $stmt = $pdo->prepare(
        'SELECT
            c.complaint_id,
            c.resident_id,
            c.category_id,
            c.title,
            c.description_enc,
            c.description_iv,
            c.has_respondent,
            c.respondent_name,
            c.respondent_contact_no,
            c.respondent_address,
            c.status,
            c.requires_hearing,
            c.hearing_date,
            c.requires_settlement,
            c.settlement_date,
            c.assigned_officer_id,
            c.updated_at,
            r.full_name AS resident_name,
            r.contact_no AS resident_contact_no,
            r.address AS resident_address

         FROM complaints c

         INNER JOIN residents r
            ON r.resident_id = c.resident_id

         WHERE c.complaint_id = ?

         FOR UPDATE'
    );

    $stmt->execute([
        $complaintId
    ]);

    $state = $stmt->fetch(PDO::FETCH_ASSOC);

    $stmt->closeCursor();

    if (!$state) {

        throw new Exception(
            'Complaint not found.'
        );
    }

    ksort($state);

    return hash(
        'sha256',
        json_encode(
            $state,
            JSON_THROW_ON_ERROR
        )
    );
}


/*
|--------------------------------------------------------------------------
| RETRIEVE CURRENT OFFICER ASSIGNMENT
|--------------------------------------------------------------------------
*/

function current_officer_assignment(
    PDO $pdo,
    int $complaintId,
    int $officerId
): ?int {

    $stmt = $pdo->prepare(
        'SELECT ca.assignment_id

         FROM complaint_assignments ca

         INNER JOIN complaints c
            ON c.complaint_id = ca.complaint_id

         WHERE ca.complaint_id = ?
         AND ca.officer_id = ?
         AND ca.active = 1
         AND ca.ended_at IS NULL
         AND c.assigned_officer_id = ca.officer_id

         ORDER BY ca.assignment_id DESC

         LIMIT 1

         FOR UPDATE'
    );

    $stmt->execute([
        $complaintId,
        $officerId
    ]);

    $assignmentId = $stmt->fetchColumn();

    $stmt->closeCursor();

    return $assignmentId !== false
        ? (int) $assignmentId
        : null;
}


/*
|--------------------------------------------------------------------------
| REQUEST APPROVAL FROM ADMIN
|--------------------------------------------------------------------------
*/

function create_update_request(
    $pdo,
    $complaintId,
    $changes,
    $reason
) {

    /*
    |--------------------------------------------------------------------------
    | NORMALIZE PROPOSED CHANGES
    |--------------------------------------------------------------------------
    */

    $resident = $changes['resident'] ?? null;

    $normalized = normalize_complaint_changes(
        $changes
    );

    if (is_array($resident)) {

        $residentData = array_intersect_key(
            $resident,
            array_flip([
                'full_name',
                'contact_no',
                'address'
            ])
        );

        if (!empty($residentData)) {

            $normalized['resident'] = $residentData;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | PREVENT EMPTY REQUESTS
    |--------------------------------------------------------------------------
    */

    if (empty($normalized)) {

        throw new Exception(
            'No changes were provided. Please modify at least one field before submitting a request.'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | VALIDATE SCHEDULES
    |--------------------------------------------------------------------------
    */

    if (isset($normalized['hearing_date'])) {

        future(
            $normalized['hearing_date'],
            'hearing date'
        );
    }

    if (isset($normalized['settlement_date'])) {

        future(
            $normalized['settlement_date'],
            'settlement date'
        );
    }

    /*
    |--------------------------------------------------------------------------
    | NORMALIZE VALUES FOR DUPLICATE COMPARISON
    |--------------------------------------------------------------------------
    */

    $canonicalize = function ($values) use (&$canonicalize) {

        ksort($values);

        foreach ($values as $key => $value) {

            if (is_array($value)) {

                $values[$key] = $canonicalize($value);

            } elseif ($value === null || $value === '') {

                $values[$key] = null;

            } elseif (
                in_array(
                    $key,
                    ['hearing_date', 'settlement_date'],
                    true
                )
                && strtotime((string) $value) !== false
            ) {

                $values[$key] = date(
                    'Y-m-d H:i:s',
                    strtotime((string) $value)
                );

            } elseif (
                in_array(
                    $key,
                    ['category_id', 'assigned_officer_id'],
                    true
                )
            ) {

                $values[$key] = (int) $value;

            } elseif (
                in_array(
                    $key,
                    [
                        'has_respondent',
                        'requires_hearing',
                        'requires_settlement'
                    ],
                    true
                )
            ) {

                $values[$key] = (int) !empty($value);

            } else {

                $values[$key] = trim((string) $value);
            }
        }

        return $values;
    };

    /*
    |--------------------------------------------------------------------------
    | TRANSACTION MANAGEMENT
    |--------------------------------------------------------------------------
    */

    $ownsTransaction = !$pdo->inTransaction();

    if ($ownsTransaction) {

        $pdo->beginTransaction();
    }

    try {

        /*
        |--------------------------------------------------------------------------
        | VALIDATE REQUESTER ACCOUNT
        |--------------------------------------------------------------------------
        */

        $stmt = $pdo->prepare(
            'SELECT
                u.user_id,
                u.is_active,
                u.deleted_at,
                r.role_name

             FROM users u

             INNER JOIN roles r
                ON r.role_id = u.role_id

             WHERE u.user_id = ?

             FOR UPDATE'
        );

        $stmt->execute([
            uid()
        ]);

        $requester = $stmt->fetch(PDO::FETCH_ASSOC);

        $stmt->closeCursor();

        if (
            !$requester
            || (int) $requester['is_active'] !== 1
            || $requester['deleted_at'] !== null
        ) {

            throw new Exception(
                'Your account is no longer active.'
            );
        }

        if (
            !in_array(
                $requester['role_name'],
                ['Officer', 'Secretary'],
                true
            )
        ) {

            throw new Exception(
                'You are not authorized to submit approval requests.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | LOCK COMPLAINT AND CAPTURE CURRENT STATE
        |--------------------------------------------------------------------------
        */

        $baseStateHash = complaint_state_hash(
            $pdo,
            (int) $complaintId
        );

        $baseAssignmentId = null;

        /*
        |--------------------------------------------------------------------------
        | VALIDATE OFFICER ASSIGNMENT
        |--------------------------------------------------------------------------
        */

        if ($requester['role_name'] === 'Officer') {

            $baseAssignmentId = current_officer_assignment(
                $pdo,
                (int) $complaintId,
                (int) uid()
            );

            if ($baseAssignmentId === null) {

                throw new Exception(
                    'You are no longer assigned to this complaint.'
                );
            }
        }

        /*
        |--------------------------------------------------------------------------
        | CHECK IDENTICAL PENDING REQUESTS
        |--------------------------------------------------------------------------
        */

        $stmt = $pdo->prepare(
            "SELECT
                request_id,
                proposed_data

             FROM update_requests

             WHERE complaint_id = ?
             AND requested_by = ?
             AND status = 'Pending'

             FOR UPDATE"
        );

        $stmt->execute([
            $complaintId,
            uid()
        ]);

        $pendingRequests = $stmt->fetchAll();

        $stmt->closeCursor();

        $newChanges = $canonicalize(
            $normalized
        );

        foreach ($pendingRequests as $request) {

            $existingChanges = json_decode(
                $request['proposed_data'],
                true
            );

            if (!is_array($existingChanges)) {

                continue;
            }

            if (
                $canonicalize($existingChanges)
                === $newChanges
            ) {

                throw new Exception(
                    'An identical request is already pending. Please wait for the Administrator to review it.'
                );
            }
        }

        /*
        |--------------------------------------------------------------------------
        | CREATE APPROVAL REQUEST WITH BASE STATE
        |--------------------------------------------------------------------------
        */

        $stmt = $pdo->prepare(
            'INSERT INTO update_requests
            (
                complaint_id,
                requested_by,
                proposed_data,
                base_state_hash,
                base_assignment_id,
                reason
            )
            VALUES (?, ?, ?, ?, ?, ?)'
        );

        $stmt->execute([
            $complaintId,
            uid(),
            json_encode(
                $normalized,
                JSON_THROW_ON_ERROR
            ),
            $baseStateHash,
            $baseAssignmentId,
            $reason
        ]);

        /*
        |--------------------------------------------------------------------------
        | COMMIT OWN TRANSACTION
        |--------------------------------------------------------------------------
        */

        if ($ownsTransaction) {

            $pdo->commit();
        }

        return $normalized;

    } catch (Throwable $e) {

        if (
            $ownsTransaction
            && $pdo->inTransaction()
        ) {

            $pdo->rollBack();
        }

        throw $e;
    }
}


/*
|--------------------------------------------------------------------------
| MAIN API
|--------------------------------------------------------------------------
*/

$action =
    $_GET['action']
    ?? '';


try {


  /*
|--------------------------------------------------------------------------
| ACTIVITY
|--------------------------------------------------------------------------
*/

if (
    $action === 'activity'
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    refresh_session_activity();

    out([
        'ok' => true,
        'remaining' => session_remaining()
    ]);

    exit;
}


/*
|--------------------------------------------------------------------------
| SESSION STATUS
|--------------------------------------------------------------------------
*/

if (
    $action === 'session_status'
    && $_SERVER['REQUEST_METHOD'] === 'GET'
) {

    out([
        'ok' => true,
        'remaining' => session_remaining(),
        'timeout' => SESSION_TIMEOUT,
        'warning' => SESSION_WARNING
    ]);

    exit;
}

/*
|--------------------------------------------------------------------------
| DASHBOARD
|--------------------------------------------------------------------------
*/

if ($action === 'dashboard') {

    $params = [];

    /*
    |--------------------------------------------------------------------------
    | ROLE FILTER
    |--------------------------------------------------------------------------
    */

    $complaintWhere = '';

    if (is_officer()) {
        $complaintWhere = ' WHERE c.assigned_officer_id = ? ';
        $params[] = uid();
    }


    /*
    |--------------------------------------------------------------------------
    | SUMMARY COUNTS
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare(
        "SELECT
            COUNT(*) AS total,

            SUM(c.status = 'Pending') AS pending,

            SUM(c.status = 'Under Review') AS review,

            SUM(c.status = 'Scheduled for Hearing') AS hearing,

            SUM(c.status = 'Under Mediation') AS mediation,

            SUM(c.status = 'Resolved') AS resolved,

            SUM(
                c.status NOT IN ('Resolved', 'Dismissed')
            ) AS active

        FROM complaints c
        $complaintWhere"
    );

    $stmt->execute($params);

    $summary = $stmt->fetch();


    /*
    |--------------------------------------------------------------------------
    | RECENT COMPLAINTS
    |--------------------------------------------------------------------------
    */

    $recentParams = [];

    $recentWhere = '';

    if (is_officer()) {
        $recentWhere =
            ' WHERE c.assigned_officer_id = ? ';

        $recentParams[] = uid();
    }


    $stmt = $pdo->prepare(
        "SELECT
            c.complaint_id,
            c.tracking_code,
            c.title,
            c.status,
            c.created_at,

            r.full_name AS resident_name,

            u.full_name AS officer_name

        FROM complaints c

        JOIN residents r
            ON r.resident_id = c.resident_id

        LEFT JOIN users u
            ON u.user_id = c.assigned_officer_id

        $recentWhere

        ORDER BY c.created_at DESC

        LIMIT 5"
    );

    $stmt->execute($recentParams);

    $recent = $stmt->fetchAll();


    /*
    |--------------------------------------------------------------------------
    | UPCOMING HEARINGS
    |--------------------------------------------------------------------------
    */

    $hearingParams = [];

    $hearingWhere = "
    WHERE c.requires_hearing = 1
    AND c.hearing_date IS NOT NULL
    AND c.hearing_date >= NOW()
    AND c.status NOT IN ('Resolved', 'Dismissed')
";

    if (is_officer()) {

        $hearingWhere .=
            " AND c.assigned_officer_id = ? ";

        $hearingParams[] = uid();
    }


    $stmt = $pdo->prepare(
        "SELECT
            c.complaint_id,
            c.tracking_code,
            c.title,
            c.status,
            c.hearing_date,

            r.full_name AS resident_name

        FROM complaints c

        JOIN residents r
            ON r.resident_id = c.resident_id

        $hearingWhere

        ORDER BY c.hearing_date ASC

        LIMIT 5"
    );

    $stmt->execute($hearingParams);

    $hearings = $stmt->fetchAll();

  /*
    |--------------------------------------------------------------------------
    | OVERDUE HEARING AND MEDIATION SCHEDULES
    |--------------------------------------------------------------------------
    */

    $overdueParams = [];
    $overdueWhere = "c.status NOT IN ('Resolved', 'Dismissed')
        AND ((c.requires_hearing = 1 AND c.hearing_date IS NOT NULL AND c.hearing_date < NOW())
          OR (c.requires_settlement = 1 AND c.settlement_date IS NOT NULL AND c.settlement_date < NOW()))";

    if (is_officer()) {
        $overdueWhere .= ' AND c.assigned_officer_id = ?';
        $overdueParams[] = uid();
    }

    $stmt = $pdo->prepare(
        "SELECT c.complaint_id, c.assigned_officer_id, c.tracking_code, c.status,
                r.full_name AS resident_name, u.full_name AS officer_name,
                'Hearing' AS schedule_type, c.hearing_date AS scheduled_at
         FROM complaints c
         JOIN residents r ON r.resident_id = c.resident_id
         LEFT JOIN users u ON u.user_id = c.assigned_officer_id
         WHERE $overdueWhere
           AND c.requires_hearing = 1 AND c.hearing_date IS NOT NULL AND c.hearing_date < NOW()
         UNION ALL
         SELECT c.complaint_id, c.assigned_officer_id, c.tracking_code, c.status,
                r.full_name AS resident_name, u.full_name AS officer_name,
                'Mediation' AS schedule_type, c.settlement_date AS scheduled_at
         FROM complaints c
         JOIN residents r ON r.resident_id = c.resident_id
         LEFT JOIN users u ON u.user_id = c.assigned_officer_id
         WHERE $overdueWhere
           AND c.requires_settlement = 1 AND c.settlement_date IS NOT NULL AND c.settlement_date < NOW()
         ORDER BY scheduled_at ASC"
    );
    $stmt->execute(array_merge($overdueParams, $overdueParams));
    $overdueSchedules = $stmt->fetchAll();

    // The unique schedule key prevents duplicate alerts on later dashboard loads.
    foreach ($overdueSchedules as $schedule) {
        if (empty($schedule['officer_name'])) {
            continue;
        }

        $pdo->beginTransaction();
        try {
           $dedupe = $pdo->prepare(
    'INSERT IGNORE INTO overdue_schedule_notifications
    (complaint_id, schedule_type, scheduled_at, officer_id)
    VALUES (?, ?, ?, ?)'
);

$dedupe->execute([
    $schedule['complaint_id'],
    $schedule['schedule_type'],
    $schedule['scheduled_at'],
    (int) $schedule['assigned_officer_id']
]);

            if ($dedupe->rowCount() === 1) {
                $notification = $pdo->prepare(
                    'INSERT INTO notifications (user_id, message, link)
                     VALUES (?, ?, ?)'
                );
                $notification->execute([
                    (int) $schedule['assigned_officer_id'],
                    "Overdue {$schedule['schedule_type']} schedule for complaint {$schedule['tracking_code']}. Please review the complaint and submit the necessary update.",
                    'complaint:' . (int) $schedule['complaint_id']
                ]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /*
    |--------------------------------------------------------------------------
    | PENDING APPROVAL REQUESTS
    |--------------------------------------------------------------------------
    */

    $approvalCount = 0;

    if (!is_officer()) {

        $stmt = $pdo->query(
            "SELECT COUNT(*) AS total
             FROM update_requests
             WHERE status = 'Pending'"
        );

        $approvalCount =
            (int) (
                $stmt->fetch()['total']
                ?? 0
            );
    }


    /*
    |--------------------------------------------------------------------------
    | OFFICER REPORTS
    |--------------------------------------------------------------------------
    */

    $reportCount = 0;

    if (is_officer()) {

        $stmt = $pdo->prepare(
            "SELECT COUNT(*) AS total
             FROM officer_reports
             WHERE officer_id = ?"
        );

        $stmt->execute([
            uid()
        ]);

        $reportCount =
            (int) (
                $stmt->fetch()['total']
                ?? 0
            );
    }


    /*
    |--------------------------------------------------------------------------
    | RETURN DASHBOARD DATA
    |--------------------------------------------------------------------------
    */

    out([

        'total' =>
            (int) ($summary['total'] ?? 0),

        'pending' =>
            (int) ($summary['pending'] ?? 0),

        'review' =>
            (int) ($summary['review'] ?? 0),

        'hearing' =>
            (int) ($summary['hearing'] ?? 0),

        'mediation' =>
            (int) ($summary['mediation'] ?? 0),

        'resolved' =>
            (int) ($summary['resolved'] ?? 0),

        'active' =>
            (int) ($summary['active'] ?? 0),

        'approval_requests' =>
            $approvalCount,

        'officer_reports' =>
            $reportCount,

        'recent' =>
            $recent,

        'hearings' =>
            $hearings,

        'overdue_schedules' =>
            $overdueSchedules

    ]);
}

    /*
    |--------------------------------------------------------------------------
    | CATEGORIES
    |--------------------------------------------------------------------------
    */

    if ($action === 'categories') {

        out(
            $pdo
                ->query(
                    'SELECT *
                     FROM complaint_categories
                     WHERE is_active = 1
                     ORDER BY category_name'
                )
                ->fetchAll()
        );
    }


    /*
    |--------------------------------------------------------------------------
    | OFFICERS
    |--------------------------------------------------------------------------
    */

    if ($action === 'officers') {

        if (
            !is_admin() &&
            !is_secretary()
        ) {
            deny();
        }


        $stmt =
            $pdo->query(
                "SELECT
                    u.user_id,
                    u.full_name
                 FROM users u
                 JOIN roles r
                 ON r.role_id = u.role_id
                 WHERE
                    r.role_name = 'Officer'
                    AND u.is_active = 1
                 ORDER BY u.full_name"
            );


        out(
            $stmt->fetchAll()
        );
    }


    /*
    |--------------------------------------------------------------------------
    | RESIDENTS
    |--------------------------------------------------------------------------
    */

    if ($action === 'residents') {

        if (is_officer()) {
            deny();
        }


        out(
            $pdo
                ->query(
                    'SELECT *
                     FROM residents
                     ORDER BY full_name'
                )
                ->fetchAll()
        );
    }


    /*
    |--------------------------------------------------------------------------
    | COMPLAINTS
    |--------------------------------------------------------------------------
    */

    if ($action === 'complaints') {

        $status =
            $_GET['status']
            ?? '';


        $sql =
            'SELECT
                c.*,

                r.full_name
                    AS resident_name,

                r.address
                    AS resident_address,

                r.contact_no
                    AS resident_contact,

                cc.category_name,

                u.full_name
                    AS officer_name,

                fn_complaint_group(
                    c.status
                )
                    AS status_group

            FROM complaints c

            JOIN residents r
            ON r.resident_id =
                c.resident_id

            LEFT JOIN complaint_categories cc
            ON cc.category_id =
                c.category_id

            LEFT JOIN users u
            ON u.user_id =
                c.assigned_officer_id';


        $where = [];

        $params = [];


        if (is_officer()) {

            $where[] =
                'c.assigned_officer_id = ?';

            $params[] =
                uid();
        }


        if (
            $status ===
            'All Active'
        ) {

            $where[] =
                "c.status NOT IN
                (
                    'Resolved',
                    'Dismissed'
                )";
        }

        elseif (
            in_array(
                $status,
                [
                    'Pending',
                    'Under Review',
                    'Scheduled for Hearing',
                    'Under Mediation',
                    'Resolved',
                    'Dismissed'
                ],
                true
            )
        ) {

            $where[] =
                'c.status = ?';

            $params[] =
                $status;
        }


        if (!empty($where)) {

            $sql .=
                ' WHERE ' .
                implode(
                    ' AND ',
                    $where
                );
        }


        $sql .=
            ' ORDER BY c.created_at DESC';


        $stmt =
            $pdo->prepare(
                $sql
            );


        $stmt->execute(
            $params
        );


        out(
            $stmt->fetchAll()
        );
    }


    /*
    |--------------------------------------------------------------------------
    | SINGLE COMPLAINT
    |--------------------------------------------------------------------------
    */

    if ($action === 'complaint') {

        $id =
            (int) (
                $_GET['id']
                ?? 0
            );


        $stmt =
            $pdo->prepare(
                'SELECT
                    c.*,

                    r.full_name
                        AS resident_name,

                    r.address
                        AS resident_address,

                    r.contact_no
                        AS resident_contact,

                    cc.category_name,

                    u.full_name
                        AS officer_name,

                    creator.full_name
                        AS created_by_name

                FROM complaints c

                JOIN residents r
                ON r.resident_id =
                    c.resident_id

                LEFT JOIN complaint_categories cc
                ON cc.category_id =
                    c.category_id

                LEFT JOIN users u
                ON u.user_id =
                    c.assigned_officer_id

                JOIN users creator
                ON creator.user_id =
                    c.created_by

                WHERE c.complaint_id = ?'
            );


        $stmt->execute([
            $id
        ]);


        $complaint =
            $stmt->fetch();


        if (!$complaint) {

            out([
                'error' =>
                    'Complaint not found'
            ], 404);
        }


        if (
            is_officer() &&
            (int) (
                $complaint[
                    'assigned_officer_id'
                ]
                ?? 0
            ) !== uid()
        ) {
            deny(
                'This complaint is not assigned to you'
            );
        }


        $complaint[
            'description'
        ] = dec(
            $complaint[
                'description_enc'
            ],
            $complaint[
                'description_iv'
            ]
        );


        /*
        | TIMELINE
        */

        $stmt =
            $pdo->prepare(
                'SELECT
                    t.*,
                    u.full_name

                 FROM complaint_timeline t

                 LEFT JOIN users u
                 ON u.user_id =
                    t.changed_by

                 WHERE t.complaint_id = ?

                 ORDER BY t.changed_at DESC'
            );


        $stmt->execute([
            $id
        ]);


        $complaint[
            'timeline'
        ] =
            $stmt->fetchAll();


        /*
        | OFFICER REPORTS
        */

        $stmt =
            $pdo->prepare(
                'SELECT
                    r.*,
                    u.full_name

                 FROM officer_reports r

                 LEFT JOIN users u
                 ON u.user_id =
                    r.officer_id

                 WHERE r.complaint_id = ?

                 ORDER BY r.created_at DESC'
            );


        $stmt->execute([
            $id
        ]);


        $complaint[
            'reports'
        ] =
            $stmt->fetchAll();


        /*
        | ASSIGNMENTS
        */

        $stmt =
            $pdo->prepare(
                'SELECT
                    a.*,

                    u.full_name
                        AS officer_name,

                    ab.full_name
                        AS assigned_by_name

                 FROM complaint_assignments a

                 JOIN users u
                 ON u.user_id =
                    a.officer_id

                 JOIN users ab
                 ON ab.user_id =
                    a.assigned_by

                 WHERE a.complaint_id = ?

                 ORDER BY a.assigned_at DESC'
            );


        $stmt->execute([
            $id
        ]);


        $complaint[
            'assignments'
        ] =
            $stmt->fetchAll();


        out(
            $complaint
        );
    }


    /*
    |--------------------------------------------------------------------------
    | CREATE COMPLAINT
    |--------------------------------------------------------------------------
    */

    if (
        $action ===
        'create_complaint'
        &&
        $_SERVER[
            'REQUEST_METHOD'
        ] === 'POST'
    ) {

        if (is_officer()) {
            deny();
        }


        $input =
            data();


        if (
            empty(
                $input['title']
            )
        ) {
            throw new Exception(
                'Complaint title is required'
            );
        }


        future(
            $input[
                'hearing_date'
            ]
            ?? null,
            'hearing date'
        );


        future(
            $input[
                'settlement_date'
            ]
            ?? null,
            'settlement date'
        );


        $pdo->beginTransaction();


        $residentId =
            (int) (
                $input[
                    'resident_id'
                ]
                ?? 0
            );


        if (!$residentId) {

            if (
                empty(
                    $input[
                        'resident_name'
                    ]
                )
                ||
                empty(
                    $input[
                        'address'
                    ]
                )
            ) {
                throw new Exception(
                    'Resident name and address are required'
                );
            }

            validate_phone_number(
    $input['contact_no'] ?? null,
    'Resident contact number'
);


// PREVENT DUPLICATE RESIDENT REGISTRATION

$input['resident_name'] = trim($input['resident_name']);
$input['contact_no'] = trim($input['contact_no']);
$input['address'] = trim($input['address']);

if (
    $input['resident_name'] === '' ||
    $input['address'] === ''
) {
    throw new Exception(
        'Resident name and address are required.'
    );
}

$duplicateResident = $pdo->prepare(
    'SELECT resident_id
     FROM residents
     WHERE LOWER(TRIM(full_name)) = LOWER(TRIM(?))
     AND contact_no = ?
     LIMIT 1'
);

$duplicateResident->execute([
    $input['resident_name'],
    $input['contact_no']
]);

if ($duplicateResident->fetchColumn() !== false) {
    throw new Exception(
        'This resident is already registered. Please select the resident from the Existing Resident dropdown.'
    );
}


            $stmt =
                $pdo->prepare(
                    'INSERT INTO residents
                    (
                        full_name,
                        contact_no,
                        address
                    )
                    VALUES (?, ?, ?)'
                );


            $stmt->execute([
                $input[
                    'resident_name'
                ],
                $input[
                    'contact_no'
                ]
                ?? null,
                $input[
                    'address'
                ]
            ]);


            $residentId =
                (int) $pdo->lastInsertId();
        }


        $next =
            (int) $pdo
                ->query(
                    'SELECT
                        IFNULL(
                            MAX(complaint_id),
                            0
                        ) + 1
                     FROM complaints'
                )
                ->fetchColumn();


        $trackingCode =
            'CP-' .
            date('Y') .
            '-' .
            str_pad(
                (string) $next,
                6,
                '0',
                STR_PAD_LEFT
            );


        [
            $encrypted,
            $iv
        ] = enc(
            $input[
                'description'
            ]
            ?? ''
        );


        $hasRespondent =
            !empty(
                $input[
                    'has_respondent'
                ]
            );


        $requiresHearing =
            !empty(
                $input[
                    'requires_hearing'
                ]
            );


        $requiresSettlement =
            !empty(
                $input[
                    'requires_settlement'
                ]
            );


       $officerId = (int) (
    $input['assigned_officer_id'] ?? 0
);

/*
|--------------------------------------------------------------------------
| VALIDATE ASSIGNED OFFICER
|--------------------------------------------------------------------------
*/

if ($officerId !== 0) {

    $stmt = $pdo->prepare(
        "SELECT u.user_id
         FROM users u
         INNER JOIN roles r
            ON r.role_id = u.role_id
         WHERE u.user_id = ?
         AND u.is_active = 1
         AND u.deleted_at IS NULL
         AND r.role_name = 'Officer'
         FOR UPDATE"
    );

    $stmt->execute([$officerId]);

    $validOfficer = $stmt->fetchColumn();

    $stmt->closeCursor();

    if ($validOfficer === false) {

        throw new Exception(
            'Please select a valid and active officer.'
        );
    }
}

        $status =
            $requiresHearing
            ? 'Scheduled for Hearing'
            : (
                $requiresSettlement
                ? 'Under Mediation'
                : 'Pending'
            );


        $stmt =
            $pdo->prepare(
                'INSERT INTO complaints
                (
                    tracking_code,
                    resident_id,
                    category_id,
                    title,
                    description_enc,
                    description_iv,
                    has_respondent,
                    respondent_name,
                    respondent_contact_no,
                    respondent_address,
                    status,
                    requires_hearing,
                    hearing_date,
                    requires_settlement,
                    settlement_date,
                    assigned_officer_id,
                    created_by
                )
                VALUES
                (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?
                )'
            );


        $stmt->execute([

            $trackingCode,

            $residentId,

            $input[
                'category_id'
            ]
            ?: null,

            $input[
                'title'
            ],

            $encrypted,

            $iv,

            $hasRespondent,

            $hasRespondent
                ? (
                    $input[
                        'respondent_name'
                    ]
                    ?? null
                )
                : null,

            $hasRespondent
                ? (
                    $input[
                        'respondent_contact_no'
                    ]
                    ?? null
                )
                : null,

            $hasRespondent
                ? (
                    $input[
                        'respondent_address'
                    ]
                    ?? null
                )
                : null,

            $status,

            $requiresHearing,

            $requiresHearing
                ? (
                    $input[
                        'hearing_date'
                    ]
                    ?: null
                )
                : null,

            $requiresSettlement,

            $requiresSettlement
                ? (
                    $input[
                        'settlement_date'
                    ]
                    ?: null
                )
                : null,

            $officerId
                ?: null,

            uid()
        ]);


        $complaintId =
            (int) $pdo->lastInsertId();


        $stmt =
            $pdo->prepare(
                'INSERT INTO complaint_timeline
                (
                    complaint_id,
                    status,
                    remarks,
                    changed_by
                )
                VALUES (?, ?, ?, ?)'
            );


        $stmt->execute([
            $complaintId,
            $status,
            'Complaint created',
            uid()
        ]);


        if ($officerId) {

            $stmt =
                $pdo->prepare(
                    'INSERT INTO complaint_assignments
                    (
                        complaint_id,
                        officer_id,
                        assigned_by
                    )
                    VALUES (?, ?, ?)'
                );


            $stmt->execute([
                $complaintId,
                $officerId,
                uid()
            ]);


            notice(
    $pdo,
    $officerId,
    "You were assigned complaint $trackingCode",
    'complaint:' . $complaintId
);
        }


        $pdo->commit();


        audit(
            $pdo,
            'Created complaint',
            'Complaints',
            $trackingCode
        );


        out([
            'ok' => true,
            'tracking_code' =>
                $trackingCode
        ]);
    }


   /*
|--------------------------------------------------------------------------
| ASSIGN OFFICER
|--------------------------------------------------------------------------
*/

if (
    $action === 'assign_officer'
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    if (!is_admin()) {
        deny('Admin assigns officers');
    }

    $input = data();

    $complaintId = (int) ($input['complaint_id'] ?? 0);
    $officerId = (int) ($input['officer_id'] ?? 0);

    if (!$complaintId || !$officerId) {
        throw new Exception(
            'Complaint and officer are required'
        );
    }

    $pdo->beginTransaction();

    $before = audit_complaint_snapshot(
        $pdo,
        $complaintId
    );

    $stmt = $pdo->prepare(
        'CALL sp_assign_officer(?, ?, ?)'
    );

    $stmt->execute([
        $complaintId,
        $officerId,
        uid()
    ]);

    $stmt->closeCursor();

    $after = audit_complaint_snapshot(
        $pdo,
        $complaintId
    );

    $actualChanges = audit_complaint_changes(
        $before,
        $after
    );

    $changed = isset(
        $actualChanges['assigned_officer_id']
    );

    if ($changed) {

        $stmt = $pdo->prepare(
            'SELECT tracking_code
             FROM complaints
             WHERE complaint_id = ?'
        );

        $stmt->execute([$complaintId]);

        $trackingCode = $stmt->fetchColumn();

        $stmt->closeCursor();

        notice(
            $pdo,
            $officerId,
            "You were assigned complaint $trackingCode",
            'complaint:' . $complaintId
        );

        audit(
            $pdo,
            'Assigned officer',
            'Complaints',
            $trackingCode,
            [
                'changes' => $actualChanges
            ]
        );
    }

    $pdo->commit();

    out([
        'ok' => true,
        'changed' => $changed,
        'message' => $changed
            ? 'Officer assigned successfully.'
            : 'Officer assignment is unchanged.'
    ]);
}

    /*
    |--------------------------------------------------------------------------
    | OFFICER UPDATE
    |--------------------------------------------------------------------------
    |
    | IMPORTANT RULE:
    |
    | Officer may directly change:
    |
    | Pending -> Under Review
    |
    | Any other status must be sent to Admin
    | as an approval request.
    |
    */

    if (
        $action ===
        'officer_update'
        &&
        $_SERVER[
            'REQUEST_METHOD'
        ] === 'POST'
    ) {

        if (!is_officer()) {
            deny();
        }


        $input =
            data();


        $complaintId =
            (int) (
                $input[
                    'complaint_id'
                ]
                ?? 0
            );


        $requestedStatus =
            $input[
                'status'
            ]
            ?? '';


        $stmt =
            $pdo->prepare(
                'SELECT *
                 FROM complaints
                 WHERE complaint_id = ?
                 AND assigned_officer_id = ?'
            );


        $stmt->execute([
            $complaintId,
            uid()
        ]);


        $complaint =
            $stmt->fetch();


        if (!$complaint) {
            deny(
                'Not assigned to you'
            );
        }


        /*
        |--------------------------------------------------------------------------
        | VALIDATE STATUS
        |--------------------------------------------------------------------------
        */

        $validStatuses = [
            'Pending',
            'Under Review',
            'Scheduled for Hearing',
            'Under Mediation',
            'Resolved',
            'Dismissed'
        ];


        if (
            !in_array(
                $requestedStatus,
                $validStatuses,
                true
            )
        ) {
            throw new Exception(
                'Invalid status'
            );
        }


        /*
        |--------------------------------------------------------------------------
        | OFFICER CAN DIRECTLY CHANGE ONLY:
        |
        | Pending -> Under Review
        |--------------------------------------------------------------------------
        */

        $directUpdate =
            $complaint['status'] ===
            'Pending'
            &&
            $requestedStatus ===
            'Under Review';


        if ($directUpdate) {

            $pdo->beginTransaction();


            $stmt =
                $pdo->prepare(
                    'UPDATE complaints
                     SET status = ?
                     WHERE complaint_id = ?'
                );


            $stmt->execute([
                'Under Review',
                $complaintId
            ]);


            $stmt =
                $pdo->prepare(
                    'INSERT INTO complaint_timeline
                    (
                        complaint_id,
                        status,
                        remarks,
                        changed_by
                    )
                    VALUES (?, ?, ?, ?)'
                );


            $stmt->execute([
                $complaintId,
                'Under Review',
                $input[
                    'remarks'
                ]
                ?? 'Officer placed complaint under review',
                uid()
            ]);


            if (
                !empty(
                    $input[
                        'report_title'
                    ]
                )
            ) {

                $stmt =
                    $pdo->prepare(
                        'INSERT INTO officer_reports
                        (
                            complaint_id,
                            officer_id,
                            report_title,
                            report_details,
                            recommendation
                        )
                        VALUES (?, ?, ?, ?, ?)'
                    );


                $stmt->execute([

                    $complaintId,

                    uid(),

                    $input[
                        'report_title'
                    ],

                    $input[
                        'report_details'
                    ]
                    ?? '',

                    $input[
                        'recommendation'
                    ]
                    ?? null
                ]);
            }


           audit(
    $pdo,
    'Officer changed status to Under Review',
    'Complaints',
    $complaint['tracking_code'],
    [
        'changes' => [
            'status' => [
                'label' => 'Status',
                'old' => 'Pending',
                'new' => 'Under Review'
            ]
        ],
        'report_submitted' =>
            !empty($input['report_title'])
    ]
);

$pdo->commit();


            out([
                'ok' => true,
                'approval_required' =>
                    false
            ]);
        }


        /*
        |--------------------------------------------------------------------------
        | EVERYTHING ELSE REQUIRES ADMIN APPROVAL
        |--------------------------------------------------------------------------
        */

        $changes = [
            'status' =>
                $requestedStatus
        ];


        /*
        |--------------------------------------------------------------------------
        | HEARING
        |--------------------------------------------------------------------------
        */

        if (
            $requestedStatus ===
            'Scheduled for Hearing'
        ) {

            $hearingDate =
                $input[
                    'hearing_date'
                ]
                ?? null;


            if (!$hearingDate) {
                throw new Exception(
                    'Hearing date is required'
                );
            }


            future(
                $hearingDate,
                'hearing date'
            );


            $changes[
                'requires_hearing'
            ] = 1;


            $changes[
                'hearing_date'
            ] = $hearingDate;
        }


        /*
        |--------------------------------------------------------------------------
        | MEDIATION
        |--------------------------------------------------------------------------
        */

        if (
            $requestedStatus ===
            'Under Mediation'
        ) {

            $settlementDate =
                $input[
                    'settlement_date'
                ]
                ?? null;


            if (!$settlementDate) {
                throw new Exception(
                    'Settlement/mediation date is required'
                );
            }


            future(
                $settlementDate,
                'settlement date'
            );


            $changes[
                'requires_settlement'
            ] = 1;


            $changes[
                'settlement_date'
            ] =
                $settlementDate;
        }


        /*
        |--------------------------------------------------------------------------
        | CREATE OFFICER REPORT IF PROVIDED
        |--------------------------------------------------------------------------
        */

        $pdo->beginTransaction();


        if (
            !empty(
                $input[
                    'report_title'
                ]
            )
        ) {

            $stmt =
                $pdo->prepare(
                    'INSERT INTO officer_reports
                    (
                        complaint_id,
                        officer_id,
                        report_title,
                        report_details,
                        recommendation
                    )
                    VALUES (?, ?, ?, ?, ?)'
                );


            $stmt->execute([

                $complaintId,

                uid(),

                $input[
                    'report_title'
                ],

                $input[
                    'report_details'
                ]
                ?? '',

                $input[
                    'recommendation'
                ]
                ?? null
            ]);
        }


        /*
        |--------------------------------------------------------------------------
        | CREATE APPROVAL REQUEST
        |--------------------------------------------------------------------------
        */

        $reason =
            $input[
                'remarks'
            ]
            ?? "Officer requested status change to $requestedStatus";


        $normalized =
            create_update_request(
                $pdo,
                $complaintId,
                $changes,
                $reason
            );


     /*
|--------------------------------------------------------------------------
| RECORD OFFICER REQUEST AUDIT
|--------------------------------------------------------------------------
*/

$requestId = (int) $pdo->lastInsertId();

$adminStmt = $pdo->query(
    "SELECT u.user_id
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     WHERE r.role_name = 'Admin'
     AND u.is_active = 1"
);

$adminIds = $adminStmt->fetchAll(PDO::FETCH_COLUMN);

$adminStmt->closeCursor();

foreach ($adminIds as $adminId) {

    notice(
        $pdo,
        (int) $adminId,
        "Officer submitted an approval request for complaint {$complaint['tracking_code']}.",
'request:' . $requestId
    );
}


$proposedChanges = [];

$fields = [
    'status' => 'Status',
    'requires_hearing' => 'Requires Hearing',
    'hearing_date' => 'Hearing Date',
    'requires_settlement' => 'Requires Mediation',
    'settlement_date' => 'Mediation Date'
];

foreach ($fields as $field => $label) {

    if (!array_key_exists($field, $normalized)) {
        continue;
    }

    $value = $normalized[$field];

    if (in_array($field, [
        'requires_hearing',
        'requires_settlement'
    ], true)) {

        $value = !empty($value)
            ? 'Yes'
            : 'No';

    } elseif ($value === '') {

        $value = null;
    }

    $proposedChanges[$field] = [
        'label' => $label,
        'proposed' => $value
    ];
}

audit(
    $pdo,
    'Officer requested approval',
    'Approval Requests',
    $complaint['tracking_code'],
    [
        'request_id' => $requestId,

        'request_status' => 'Pending',

        'reason_provided' =>
            trim((string) $reason) !== '',

        'report_submitted' =>
            !empty($input['report_title']),

        'proposed_changes' => $proposedChanges
    ]
);

/*
|--------------------------------------------------------------------------
| COMMIT TRANSACTION
|--------------------------------------------------------------------------
*/

$pdo->commit();


        out([
            'ok' => true,

            'approval_required' =>
                true,

            'message' =>
                'Your update was sent to the Administrator for approval.'
        ]);
    }

    /*
|--------------------------------------------------------------------------
| REQUEST UPDATE
|--------------------------------------------------------------------------
*/

if (
    $action === 'request_update'
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    if (is_officer()) {
        deny('Officer uses update/report only');
    }

    $input = data();

    $complaintId = (int) (
        $input['complaint_id'] ?? 0
    );

    if (!$complaintId) {
        throw new Exception(
            'Complaint is required'
        );
    }

    $changes = $input['changes'] ?? [];

    if (!is_array($changes)) {
        throw new Exception('Invalid changes');
    }

    $reason = $input['reason']
        ?? 'Requested correction';

    $pdo->beginTransaction();

    /*
    |--------------------------------------------------------------------------
    | RETRIEVE COMPLAINT INFORMATION
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare(
        'SELECT tracking_code
         FROM complaints
         WHERE complaint_id = ?
         FOR UPDATE'
    );

    $stmt->execute([$complaintId]);

    $trackingCode = $stmt->fetchColumn();

    $stmt->closeCursor();

    if (!$trackingCode) {
        throw new Exception('Complaint not found');
    }

    /*
    |--------------------------------------------------------------------------
    | CREATE APPROVAL REQUEST
    |--------------------------------------------------------------------------
    */

    $normalized = create_update_request(
        $pdo,
        $complaintId,
        $changes,
        $reason
    );

    $requestId = (int) $pdo->lastInsertId();

    $adminStmt = $pdo->query(
    "SELECT u.user_id
     FROM users u
     JOIN roles r ON r.role_id = u.role_id
     WHERE r.role_name = 'Admin'
     AND u.is_active = 1"
);

$adminIds = $adminStmt->fetchAll(PDO::FETCH_COLUMN);

$adminStmt->closeCursor();

foreach ($adminIds as $adminId) {

    if ((int) $adminId === uid()) {
        continue;
    }

    notice(
        $pdo,
        (int) $adminId,
       "Secretary submitted an update request for complaint $trackingCode.",
'request:' . $requestId
    );
}

    /*
    |--------------------------------------------------------------------------
    | PREPARE SAFE PROPOSED CHANGE DETAILS
    |--------------------------------------------------------------------------
    */

    $proposedChanges = [];

    $fields = [
        'title' => 'Title',
        'status' => 'Status',
        'category_id' => 'Category',
        'assigned_officer_id' => 'Assigned Officer',
        'has_respondent' => 'Has Respondent',
        'requires_hearing' => 'Requires Hearing',
        'hearing_date' => 'Hearing Date',
        'requires_settlement' => 'Requires Mediation',
        'settlement_date' => 'Mediation Date'
    ];

    foreach ($fields as $field => $label) {

        if (!array_key_exists($field, $normalized)) {
            continue;
        }

        $value = $normalized[$field];

        if ($field === 'assigned_officer_id') {

            if (!$value) {

                $value = 'Unassigned';

            } else {

                $stmt = $pdo->prepare(
                    'SELECT full_name
                     FROM users
                     WHERE user_id = ?'
                );

                $stmt->execute([(int) $value]);

                $value = $stmt->fetchColumn()
                    ?: 'Unknown officer';

                $stmt->closeCursor();
            }

        } elseif ($field === 'category_id') {

            if (!$value) {

                $value = 'Not specified';

            } else {

                $stmt = $pdo->prepare(
                    'SELECT category_name
                     FROM complaint_categories
                     WHERE category_id = ?'
                );

                $stmt->execute([(int) $value]);

                $value = $stmt->fetchColumn()
                    ?: 'Unknown category';

                $stmt->closeCursor();
            }

        } elseif (in_array($field, [
            'has_respondent',
            'requires_hearing',
            'requires_settlement'
        ], true)) {

            $value = !empty($value)
                ? 'Yes'
                : 'No';

        } elseif ($value === '') {

            $value = null;
        }

        $proposedChanges[$field] = [
            'label' => $label,
            'proposed' => $value
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | PROTECT SENSITIVE COMPLAINT INFORMATION
    |--------------------------------------------------------------------------
    */

    $sensitiveFields = [
        'description' => 'Complaint Description',
        'respondent_name' => 'Respondent Name',
        'respondent_contact_no' => 'Respondent Contact Number',
        'respondent_address' => 'Respondent Address'
    ];

    foreach ($sensitiveFields as $field => $label) {

        if (array_key_exists($field, $normalized)) {

            $proposedChanges[$field] = [
                'label' => $label,
                'modification_requested' => true
            ];
        }
    }

    /*
    |--------------------------------------------------------------------------
    | PROTECT SENSITIVE RESIDENT INFORMATION
    |--------------------------------------------------------------------------
    */

    $residentFields = [
        'full_name' => 'Complainant Name',
        'contact_no' => 'Complainant Contact Number',
        'address' => 'Complainant Address'
    ];

    $resident = $normalized['resident'] ?? [];

    if (is_array($resident)) {

        foreach ($residentFields as $field => $label) {

            if (array_key_exists($field, $resident)) {

                $proposedChanges['resident_' . $field] = [
                    'label' => $label,
                    'modification_requested' => true
                ];
            }
        }
    }

    /*
    |--------------------------------------------------------------------------
    | RECORD REQUEST SUBMISSION AUDIT
    |--------------------------------------------------------------------------
    */

    audit(
        $pdo,
        'Requested update',
        'Approval Requests',
        $trackingCode,
        [
            'request_id' => $requestId,
            'request_status' => 'Pending',
            'reason_provided' =>
                trim((string) $reason) !== '',
            'proposed_changes' => $proposedChanges
        ]
    );

    /*
    |--------------------------------------------------------------------------
    | COMMIT TRANSACTION
    |--------------------------------------------------------------------------
    */

    $pdo->commit();

    out([
        'ok' => true
    ]);
}

  /*
|--------------------------------------------------------------------------
| ADMIN UPDATE COMPLAINT
|--------------------------------------------------------------------------
*/

if (
    $action === 'admin_update_complaint'
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    if (!is_admin()) {
        deny();
    }

    $input = data();

    $complaintId = (int) (
        $input['complaint_id'] ?? 0
    );

    if (!$complaintId) {
        throw new Exception(
            'Complaint is required'
        );
    }

    $pdo->beginTransaction();

    /*
    |--------------------------------------------------------------------------
    | CAPTURE ORIGINAL VALUES
    |--------------------------------------------------------------------------
    */

    $before = audit_complaint_snapshot(
        $pdo,
        $complaintId
    );

    /*
    |--------------------------------------------------------------------------
    | APPLY COMPLAINT CHANGES
    |--------------------------------------------------------------------------
    */

    $trackingCode = apply_complaint_changes(
        $pdo,
        $complaintId,
        $input['changes'] ?? [],
        uid(),
        true
    );

    /*
    |--------------------------------------------------------------------------
    | CAPTURE UPDATED VALUES
    |--------------------------------------------------------------------------
    */

    $after = audit_complaint_snapshot(
        $pdo,
        $complaintId
    );

    /*
    |--------------------------------------------------------------------------
    | IDENTIFY ACTUAL CHANGES
    |--------------------------------------------------------------------------
    */

    $actualChanges = audit_complaint_changes(
        $before,
        $after
    );

    /*
    |--------------------------------------------------------------------------
    | RECORD TIMELINE AND AUDIT
    |--------------------------------------------------------------------------
    */

    if (!empty($actualChanges)) {

        $stmt = $pdo->prepare(
            'INSERT INTO complaint_timeline
            (
                complaint_id,
                status,
                remarks,
                changed_by
            )
            SELECT
                complaint_id,
                status,
                ?,
                ?
            FROM complaints
            WHERE complaint_id = ?'
        );

        $stmt->execute([
            'Administrator updated complaint information',
            uid(),
            $complaintId
        ]);

        $stmt->closeCursor();

        audit(
            $pdo,
            'Updated complaint',
            'Complaints',
            $trackingCode,
            [
                'changes' => $actualChanges
            ]
        );
    }

    /*
    |--------------------------------------------------------------------------
    | COMMIT TRANSACTION
    |--------------------------------------------------------------------------
    */

    $pdo->commit();

    out([
        'ok' => true,
        'changed' => !empty($actualChanges)
    ]);
}

  
/*
|--------------------------------------------------------------------------
| APPROVAL REQUESTS
|--------------------------------------------------------------------------
*/

if ($action === 'requests') {

   // Staff may view requests according to their role.
if (!is_admin() && !is_secretary() && !is_officer()) {
    deny();
}
    if (is_admin()) {

        // Administrator can see all users' requests.
        $stmt = $pdo->query(
            "SELECT
                ur.*,
                c.title,
                c.tracking_code,
                u.full_name AS requester,
                assigned_officer.full_name AS assigned_officer_name
             FROM update_requests ur
             JOIN complaints c
                ON c.complaint_id = ur.complaint_id
             JOIN users u
                ON u.user_id = ur.requested_by
             LEFT JOIN users assigned_officer
                ON assigned_officer.user_id =
                   CAST(
                       JSON_UNQUOTE(
                           JSON_EXTRACT(
                               ur.proposed_data,
                               '$.assigned_officer_id'
                           )
                       ) AS UNSIGNED
                   )
             ORDER BY ur.requested_at DESC"
        );

    } else {

        // Secretary can see only her own submitted requests.
        $stmt = $pdo->prepare(
            "SELECT
                ur.*,
                c.title,
                c.tracking_code,
                u.full_name AS requester,
                assigned_officer.full_name AS assigned_officer_name
             FROM update_requests ur
             JOIN complaints c
                ON c.complaint_id = ur.complaint_id
             JOIN users u
                ON u.user_id = ur.requested_by
             LEFT JOIN users assigned_officer
                ON assigned_officer.user_id =
                   CAST(
                       JSON_UNQUOTE(
                           JSON_EXTRACT(
                               ur.proposed_data,
                               '$.assigned_officer_id'
                           )
                       ) AS UNSIGNED
                   )
             WHERE ur.requested_by = ?
             ORDER BY ur.requested_at DESC"
        );

        $stmt->execute([
            uid()
        ]);
    }

    out(
        $stmt->fetchAll()
    );
}


/*
|--------------------------------------------------------------------------
| REVIEW APPROVAL REQUEST
|--------------------------------------------------------------------------
*/

if (
    $action === 'review_request'
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    if (!is_admin()) {
        deny();
    }

    $input = data();

    $pdo->beginTransaction();

    /*
    |--------------------------------------------------------------------------
    | LOCK PENDING REQUEST
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare(
        "SELECT *
         FROM update_requests
         WHERE request_id = ?
         AND status = 'Pending'
         FOR UPDATE"
    );

    $stmt->execute([
        (int) ($input['request_id'] ?? 0)
    ]);

    $request = $stmt->fetch();

    $stmt->closeCursor();

    if (!$request) {

        throw new Exception(
            'Request not found or already reviewed.'
        );
    }

    $complaintId = (int) $request['complaint_id'];

    $approve = !empty($input['approve']);

    $decision = $approve
        ? 'Approved'
        : 'Rejected';

    $adminNotes = $input['admin_notes'] ?? null;

    /*
    |--------------------------------------------------------------------------
    | GET COMPLAINT AND REQUESTER INFORMATION
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare(
        'SELECT
            c.tracking_code,
            u.full_name AS requester_name

         FROM complaints c

         LEFT JOIN users u
            ON u.user_id = ?

         WHERE c.complaint_id = ?'
    );

    $stmt->execute([
        $request['requested_by'],
        $complaintId
    ]);

    $information = $stmt->fetch();

    $stmt->closeCursor();

    if (!$information) {

        throw new Exception(
            'Complaint not found.'
        );
    }

    $trackingCode = $information['tracking_code'];

    $requesterName =
        $information['requester_name']
        ?? 'Unknown user';

    $actualChanges = [];

    /*
    |--------------------------------------------------------------------------
    | APPROVAL VALIDATION
    |--------------------------------------------------------------------------
    */

    if ($approve) {

        /*
        |--------------------------------------------------------------------------
        | VALIDATE REQUESTER ACCOUNT
        |--------------------------------------------------------------------------
        */

        $stmt = $pdo->prepare(
            'SELECT
                u.user_id,
                u.is_active,
                u.deleted_at,
                r.role_name

             FROM users u

             INNER JOIN roles r
                ON r.role_id = u.role_id

             WHERE u.user_id = ?

             FOR UPDATE'
        );

        $stmt->execute([
            $request['requested_by']
        ]);

        $requester = $stmt->fetch(PDO::FETCH_ASSOC);

        $stmt->closeCursor();

        if (
            !$requester
            || (int) $requester['is_active'] !== 1
            || $requester['deleted_at'] !== null
        ) {

            throw new Exception(
                'This request cannot be approved because the requester account is inactive or deleted. Please reject this request.'
            );
        }

        if (
            !in_array(
                $requester['role_name'],
                ['Officer', 'Secretary'],
                true
            )
        ) {

            throw new Exception(
                'The requester is no longer authorized to submit approval requests. Please reject this request.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | PREVENT APPROVAL OF UNVERIFIED LEGACY REQUESTS
        |--------------------------------------------------------------------------
        */

        if (empty($request['base_state_hash'])) {

            throw new Exception(
                'This request was submitted before approval validation was implemented. Please reject it and ask the requester to submit a new request.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | LOCK AND RETRIEVE CURRENT COMPLAINT STATE
        |--------------------------------------------------------------------------
        */

        $currentStateHash = complaint_state_hash(
            $pdo,
            $complaintId
        );

        /*
        |--------------------------------------------------------------------------
        | VALIDATE ORIGINAL OFFICER ASSIGNMENT
        |--------------------------------------------------------------------------
        */

        if ($requester['role_name'] === 'Officer') {

            $currentAssignmentId =
                current_officer_assignment(
                    $pdo,
                    $complaintId,
                    (int) $request['requested_by']
                );

            if (
                $request['base_assignment_id'] === null
                || $currentAssignmentId === null
                || $currentAssignmentId !==
                    (int) $request['base_assignment_id']
            ) {

                throw new Exception(
                    'This request cannot be approved because the original officer assignment is no longer valid. Please reject this request.'
                );
            }

        } elseif ($request['base_assignment_id'] !== null) {

            throw new Exception(
                'The requester role has changed since submission. Please reject this request.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | PREVENT OUTDATED APPROVAL REQUESTS
        |--------------------------------------------------------------------------
        */

        if (
            !hash_equals(
                $request['base_state_hash'],
                $currentStateHash
            )
        ) {

            throw new Exception(
                'This request is outdated because the complaint or resident information has changed since submission. Please reject this request and ask the requester to submit an updated request.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | DECODE PROPOSED CHANGES
        |--------------------------------------------------------------------------
        */

        $changes = json_decode(
            $request['proposed_data'],
            true,
            512,
            JSON_THROW_ON_ERROR
        );

        if (!is_array($changes) || empty($changes)) {

            throw new Exception(
                'The request contains no valid proposed changes.'
            );
        }

        /*
        |--------------------------------------------------------------------------
        | CAPTURE BEFORE STATE
        |--------------------------------------------------------------------------
        */

        $before = audit_complaint_snapshot(
            $pdo,
            $complaintId
        );

        /*
        |--------------------------------------------------------------------------
        | APPLY APPROVED CHANGES
        |--------------------------------------------------------------------------
        */

        $trackingCode = apply_complaint_changes(
            $pdo,
            $complaintId,
            $changes,
            uid()
        );

        /*
        |--------------------------------------------------------------------------
        | CAPTURE AFTER STATE
        |--------------------------------------------------------------------------
        */

        $after = audit_complaint_snapshot(
            $pdo,
            $complaintId
        );

        $actualChanges = audit_complaint_changes(
            $before,
            $after
        );

        /*
        |--------------------------------------------------------------------------
        | RECORD COMPLAINT TIMELINE
        |--------------------------------------------------------------------------
        */

        if (!empty($actualChanges)) {

            $stmt = $pdo->prepare(
                'INSERT INTO complaint_timeline
                (
                    complaint_id,
                    status,
                    remarks,
                    changed_by
                )
                SELECT
                    complaint_id,
                    status,
                    ?,
                    ?
                FROM complaints
                WHERE complaint_id = ?'
            );

            $stmt->execute([
                'Admin approved requested update',
                uid(),
                $complaintId
            ]);

            $stmt->closeCursor();
        }
    }

    /*
    |--------------------------------------------------------------------------
    | SAVE ADMIN DECISION
    |--------------------------------------------------------------------------
    */

    $stmt = $pdo->prepare(
        'UPDATE update_requests
         SET
            status = ?,
            reviewed_by = ?,
            admin_notes = ?,
            reviewed_at = NOW()
         WHERE request_id = ?'
    );

    $stmt->execute([
        $decision,
        uid(),
        $adminNotes,
        $request['request_id']
    ]);

    $stmt->closeCursor();

    /*
    |--------------------------------------------------------------------------
    | RECORD AUDIT DETAILS
    |--------------------------------------------------------------------------
    */

    $auditDetails = [
        'request_id' =>
            (int) $request['request_id'],

        'requested_by' =>
            $requesterName,

        'requested_by_id' =>
            (int) $request['requested_by'],

        'decision' =>
            $decision,

        'review_notes_provided' =>
            trim((string) $adminNotes) !== ''
    ];

    if ($approve) {

        $auditDetails['validation_passed'] = true;

        $auditDetails['changes_applied'] =
            !empty($actualChanges);

        $auditDetails['changes'] =
            $actualChanges;
    }

    audit(
        $pdo,
        $approve
            ? 'Approved update'
            : 'Rejected update',
        'Approval Requests',
        $trackingCode,
        $auditDetails
    );

    /*
    |--------------------------------------------------------------------------
    | NOTIFY REQUESTER
    |--------------------------------------------------------------------------
    */

    notice(
        $pdo,
        (int) $request['requested_by'],
        "Your update request #{$request['request_id']} for complaint $trackingCode has been "
        . strtolower($decision)
        . ".",
        'request:' . (int) $request['request_id']
    );

    /*
    |--------------------------------------------------------------------------
    | COMMIT TRANSACTION
    |--------------------------------------------------------------------------
    */

    $pdo->commit();

    out([
        'ok' => true
    ]);
}

        /*
    |--------------------------------------------------------------------------
    | NOTIFICATIONS
    |--------------------------------------------------------------------------
    */

    if ($action === 'notifications') {

        $stmt = $pdo->prepare(
            'SELECT
                notification_id,
                user_id,
                message,
                link,
                is_read,
                created_at

             FROM notifications

             WHERE user_id = ?

             ORDER BY
                created_at DESC,
                notification_id DESC'
        );

        $stmt->execute([
            uid()
        ]);

        out(
            $stmt->fetchAll()
        );
    }


    /*
    |--------------------------------------------------------------------------
    | UNREAD NOTIFICATION COUNT
    |--------------------------------------------------------------------------
    */

    if ($action === 'notification_count') {

        $stmt = $pdo->prepare(
            'SELECT COUNT(*)
             FROM notifications
             WHERE user_id = ?
             AND is_read = 0'
        );

        $stmt->execute([
            uid()
        ]);

        out([
            'unread_count' => (int) $stmt->fetchColumn()
        ]);
    }


    /*
    |--------------------------------------------------------------------------
    | MARK INDIVIDUAL NOTIFICATION AS READ
    |--------------------------------------------------------------------------
    */

    if (
        $action === 'mark_notification'
        &&
        $_SERVER['REQUEST_METHOD'] === 'POST'
    ) {

        $input = data();

        $notificationId = (int) (
            $input['notification_id'] ?? 0
        );

        if ($notificationId <= 0) {

            out([
                'error' => 'Invalid notification.'
            ], 400);
        }


        // Verify that the notification belongs
        // to the currently logged-in user.

        $stmt = $pdo->prepare(
            'SELECT notification_id
             FROM notifications
             WHERE notification_id = ?
             AND user_id = ?'
        );

        $stmt->execute([
            $notificationId,
            uid()
        ]);

        if (!$stmt->fetchColumn()) {

            out([
                'error' => 'Notification not found.'
            ], 404);
        }


        // Mark the notification as read.

        $stmt = $pdo->prepare(
            'UPDATE notifications
             SET is_read = 1
             WHERE notification_id = ?
             AND user_id = ?
             AND is_read = 0'
        );

        $stmt->execute([
            $notificationId,
            uid()
        ]);


        // Retrieve the updated unread count.

        $countStmt = $pdo->prepare(
            'SELECT COUNT(*)
             FROM notifications
             WHERE user_id = ?
             AND is_read = 0'
        );

        $countStmt->execute([
            uid()
        ]);

        out([
            'ok' => true,
            'message' => 'Notification marked as read.',
            'unread_count' =>
                (int) $countStmt->fetchColumn()
        ]);
    }


    /*
    |--------------------------------------------------------------------------
    | MARK ALL NOTIFICATIONS AS READ
    |--------------------------------------------------------------------------
    */

    if (
        $action === 'mark_all_notifications'
        &&
        $_SERVER['REQUEST_METHOD'] === 'POST'
    ) {

        $stmt = $pdo->prepare(
            'UPDATE notifications
             SET is_read = 1
             WHERE user_id = ?
             AND is_read = 0'
        );

        $stmt->execute([
            uid()
        ]);

        $updatedCount = $stmt->rowCount();

        $countStmt = $pdo->prepare(
            'SELECT COUNT(*)
             FROM notifications
             WHERE user_id = ?
             AND is_read = 0'
        );

        $countStmt->execute([
            uid()
        ]);

        out([
            'ok' => true,
            'message' => 'All notifications marked as read.',
            'updated_count' => $updatedCount,
            'unread_count' =>
                (int) $countStmt->fetchColumn()
        ]);
    }

    /*
    |--------------------------------------------------------------------------
    | USERS
    |--------------------------------------------------------------------------
    */

    if (
        $action ===
        'users'
    ) {

        if (!is_admin()) {
            deny();
        }


        out(
            $pdo
                ->query(
                    'SELECT
    u.user_id,
    u.full_name,
    u.username,
    u.role_id,
    u.email,
    u.contact_no,
    u.address,
    u.is_active,
    u.created_at,
    r.role_name
FROM users u
JOIN roles r
ON r.role_id = u.role_id
WHERE u.deleted_at IS NULL
ORDER BY u.created_at DESC'
                )
                ->fetchAll()
        );
    }


    /*
    |--------------------------------------------------------------------------
    | ROLES
    |--------------------------------------------------------------------------
    */

    if (
        $action ===
        'roles'
    ) {

        if (!is_admin()) {
            deny();
        }


        out(
            $pdo
                ->query(
                    'SELECT *
                     FROM roles'
                )
                ->fetchAll()
        );
    }


    /*
|--------------------------------------------------------------------------
| CREATE USER
|--------------------------------------------------------------------------
*/

if (
    $action === 'create_user'
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    if (!is_admin()) {
        deny();
    }

    $input = data();

    /*
    |--------------------------------------------------------------------------
    | CONTACT NUMBER VALIDATION
    |--------------------------------------------------------------------------
    */

    $contactNo = trim((string) ($input['contact_no'] ?? ''));

    if ($contactNo === '') {
        out([
            'error' => 'Contact number is required.'
        ], 400);
        exit;
    }

    if (!preg_match('/^[0-9]{11}$/D', $contactNo)) {
        out([
            'error' => 'Contact number must contain exactly 11 digits.'
        ], 400);
        exit;
    }


/*
|--------------------------------------------------------------------------
| ADDRESS VALIDATION
|--------------------------------------------------------------------------
*/

$address = trim((string) ($input['address'] ?? ''));

if ($address === '') {
    out([
        'error' => 'Address is required.'
    ], 400);
    exit;
}


    $pdo->beginTransaction();

    try {

        $actor = $pdo->prepare(
            'SET @audit_actor_id = ?'
        );

        $actor->execute([uid()]);
        $actor->closeCursor();

        $stmt = $pdo->prepare(
            'INSERT INTO users
            (
                role_id,
                full_name,
                username,
                password_hash,
                email,
                contact_no,
                address
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)'
        );

        $stmt->execute([
            (int) $input['role_id'],

            $input['full_name'],

            $input['username'],

            password_hash(
                $input['password'],
                PASSWORD_DEFAULT
            ),

            $input['email'] ?? null,

            $contactNo,

            $address
        ]);

        $stmt->closeCursor();

        $pdo->commit();

    } catch (Throwable $e) {

        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        throw $e;

    } finally {

        $pdo->exec(
            'SET @audit_actor_id = NULL'
        );
    }

    out([
        'ok' => true
    ]);
}

/*
|--------------------------------------------------------------------------
| USER DEACTIVATION REQUIREMENTS
|--------------------------------------------------------------------------
*/

if ($action === 'deactivation_requirements') {

    if (!is_admin()) {
        deny();
    }

    $targetId = (int) ($_GET['id'] ?? 0);

    $stmt = $pdo->prepare(
        "SELECT complaint_id, tracking_code, title, status
         FROM complaints
         WHERE assigned_officer_id = ?
         AND status NOT IN ('Resolved', 'Dismissed')
         ORDER BY complaint_id"
    );

    $stmt->execute([$targetId]);

    $complaints = $stmt->fetchAll();

    $stmt = $pdo->prepare(
        "SELECT u.user_id, u.full_name
         FROM users u
         JOIN roles r ON r.role_id = u.role_id
         WHERE r.role_name = 'Officer'
         AND u.is_active = 1
         AND u.user_id <> ?
         ORDER BY u.full_name"
    );

    $stmt->execute([$targetId]);

    out([
        'complaints' => $complaints,
        'officers' => $stmt->fetchAll()
    ]);
}


/*
|--------------------------------------------------------------------------
| DEACTIVATE / REACTIVATE USER
|--------------------------------------------------------------------------
*/

if (
    in_array(
        $action,
        ['deactivate_user', 'reactivate_user'],
        true
    )
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    if (!is_admin()) {
        deny();
    }

    $input = data();

    $targetId = (int) ($input['user_id'] ?? 0);

    $active = $action === 'reactivate_user' ? 1 : 0;

    if ($targetId <= 0) {
        throw new Exception('Invalid user account.');
    }

    if (!$active && $targetId === uid()) {
        throw new Exception(
            'You cannot deactivate your own account.'
        );
    }

    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        "SELECT u.user_id, u.username, u.full_name,
                u.is_active, r.role_name
         FROM users u
         JOIN roles r ON r.role_id = u.role_id
         WHERE u.user_id = ?
AND u.deleted_at IS NULL
FOR UPDATE"
    );

    $stmt->execute([$targetId]);

    $target = $stmt->fetch();

    $stmt->closeCursor();

    if (!$target) {
        throw new Exception('User account not found.');
    }

    if ((int) $target['is_active'] === $active) {
        throw new Exception(
            $active
                ? 'This account is already active.'
                : 'This account is already deactivated.'
        );
    }

    $reassignedCount = 0;

    if (!$active) {

        /*
        | PROTECT LAST ACTIVE ADMIN
        */

        if ($target['role_name'] === 'Admin') {

            $stmt = $pdo->query(
                "SELECT u.user_id
                 FROM users u
                 JOIN roles r ON r.role_id = u.role_id
                 WHERE r.role_name = 'Admin'
                 AND u.is_active = 1
                 FOR UPDATE"
            );

            $admins = $stmt->fetchAll();

            $stmt->closeCursor();

            if (count($admins) <= 1) {
                throw new Exception(
                    'The last active administrator cannot be deactivated.'
                );
            }
        }

        /*
        | GET ONGOING COMPLAINTS
        */

        $stmt = $pdo->prepare(
            "SELECT complaint_id, tracking_code, title
             FROM complaints
             WHERE assigned_officer_id = ?
             AND status NOT IN ('Resolved', 'Dismissed')
             ORDER BY complaint_id
             FOR UPDATE"
        );

        $stmt->execute([$targetId]);

        $complaints = $stmt->fetchAll();

        $stmt->closeCursor();

        $reassignments = $input['reassignments'] ?? [];

        /*
        | VALIDATE ALL REPLACEMENTS FIRST
        */

        foreach ($complaints as $complaint) {

            $complaintId = (int) $complaint['complaint_id'];

            $replacementId = (int) (
                $reassignments[$complaintId] ?? 0
            );

            if (
                $replacementId <= 0
                || $replacementId === $targetId
            ) {
                throw new Exception(
                    'Select a replacement officer for every ongoing complaint.'
                );
            }

            $stmt = $pdo->prepare(
                "SELECT u.user_id
                 FROM users u
                 JOIN roles r ON r.role_id = u.role_id
                 WHERE u.user_id = ?
                 AND u.is_active = 1
                 AND r.role_name = 'Officer'
                 FOR UPDATE"
            );

            $stmt->execute([$replacementId]);

            $valid = $stmt->fetchColumn();

            $stmt->closeCursor();

            if (!$valid) {
                throw new Exception(
                    'A selected replacement officer is invalid or inactive.'
                );
            }
        }

        /*
        | REASSIGN EACH COMPLAINT
        */

        foreach ($complaints as $complaint) {

            $complaintId = (int) $complaint['complaint_id'];

            $replacementId = (int) (
                $reassignments[$complaintId]
            );

            $before = audit_complaint_snapshot(
                $pdo,
                $complaintId
            );

            $stmt = $pdo->prepare(
                'CALL sp_assign_officer(?, ?, ?)'
            );

            $stmt->execute([
                $complaintId,
                $replacementId,
                uid()
            ]);

            $stmt->closeCursor();

            $after = audit_complaint_snapshot(
                $pdo,
                $complaintId
            );

            $changes = audit_complaint_changes(
                $before,
                $after
            );

            notice(
                $pdo,
                $replacementId,
                "You were assigned complaint {$complaint['tracking_code']} following officer deactivation.",
                'complaint:' . $complaintId
            );

            audit(
                $pdo,
                'Reassigned officer',
                'Complaints',
                $complaint['tracking_code'],
                [
                    'changes' => $changes,
                    'reason' => 'Officer deactivation'
                ]
            );

            $reassignedCount++;
        }
    }

    /*
    | UPDATE ACCOUNT STATUS
    */

    $stmt = $pdo->prepare(
        'UPDATE users
         SET is_active = ?
         WHERE user_id = ?'
    );

    $stmt->execute([$active, $targetId]);

    audit(
        $pdo,
        $active ? 'User reactivated' : 'User deactivated',
        'Users',
        $target['username'],
        [
            'changes' => [
                'is_active' => [
                    'label' => 'Account Status',
                    'old' => $active ? 'Deactivated' : 'Active',
                    'new' => $active ? 'Active' : 'Deactivated'
                ]
            ],
            'reassigned_complaints' => $reassignedCount
        ]
    );

    $pdo->commit();

    out([
        'ok' => true,
        'reassigned_count' => $reassignedCount,
        'message' => $active
            ? 'User account reactivated successfully.'
            : "User account deactivated successfully. Complaints reassigned: $reassignedCount."
    ]);
}



/*
|--------------------------------------------------------------------------
| DELETE USER
|--------------------------------------------------------------------------
*/

if (
    $action === 'delete_user'
    && $_SERVER['REQUEST_METHOD'] === 'POST'
) {

    if (!is_admin()) {
        deny();
    }

    $input = data();

    $targetId = (int) ($input['user_id'] ?? 0);

    if ($targetId <= 0) {
        out([
            'error' => 'Invalid user account.'
        ], 400);
        exit;
    }

    if ($targetId === (int) uid()) {
        out([
            'error' => 'You cannot delete your own account.'
        ], 400);
        exit;
    }

    $pdo->beginTransaction();

    try {

        /*
        |--------------------------------------------------------------------------
        | CHECK TARGET ACCOUNT
        |--------------------------------------------------------------------------
        */

        $stmt = $pdo->prepare(
            "SELECT user_id, full_name, username,
                    is_active, deleted_at
             FROM users
             WHERE user_id = ?
             FOR UPDATE"
        );

        $stmt->execute([$targetId]);

        $target = $stmt->fetch();

        $stmt->closeCursor();

        if (!$target || $target['deleted_at'] !== null) {
            throw new RuntimeException(
                'User account does not exist or has already been deleted.'
            );
        }

        if ((int) $target['is_active'] === 1) {
            throw new RuntimeException(
                'Deactivate the account before deleting it.'
            );
        }


        /*
        |--------------------------------------------------------------------------
        | CHECK ONGOING COMPLAINTS
        |--------------------------------------------------------------------------
        */

        $stmt = $pdo->prepare(
            "SELECT complaint_id
             FROM complaints
             WHERE assigned_officer_id = ?
             AND status NOT IN ('Resolved', 'Dismissed')
             FOR UPDATE"
        );

        $stmt->execute([$targetId]);

        $ongoingComplaints = $stmt->fetchAll();

        $stmt->closeCursor();

        if (!empty($ongoingComplaints)) {
            throw new RuntimeException(
                'Reassign all ongoing complaints before deleting this account.'
            );
        }


        /*
        |--------------------------------------------------------------------------
        | CHECK ASSOCIATED RECORDS
        |--------------------------------------------------------------------------
        */

        $references = [

            ['audit_trail', 'user_id'],

            ['complaints', 'created_by'],

            ['complaints', 'assigned_officer_id'],

            ['complaint_assignments', 'assigned_by'],

            ['complaint_assignments', 'officer_id'],

            ['complaint_timeline', 'changed_by'],

            ['hearing_reminders', 'user_id'],

            ['notifications', 'user_id'],

            ['officer_reports', 'officer_id'],

            ['overdue_schedule_notifications', 'officer_id'],

            ['update_requests', 'requested_by'],

            ['update_requests', 'reviewed_by']

        ];

        $hasAssociatedRecords = false;

        foreach ($references as [$table, $column]) {

            $stmt = $pdo->prepare(
                "SELECT 1
                 FROM `$table`
                 WHERE `$column` = ?
                 LIMIT 1
                 FOR UPDATE"
            );

            $stmt->execute([$targetId]);

            $exists = $stmt->fetchColumn();

            $stmt->closeCursor();

            if ($exists !== false) {

                $hasAssociatedRecords = true;

                break;
            }
        }


        /*
        |--------------------------------------------------------------------------
        | SOFT DELETE OR PERMANENT DELETE
        |--------------------------------------------------------------------------
        */

        if ($hasAssociatedRecords) {

            $stmt = $pdo->prepare(
                "UPDATE users
                 SET is_active = 0,
                     deleted_at = NOW()
                 WHERE user_id = ?"
            );

            $stmt->execute([$targetId]);

            $stmt->closeCursor();

            $deletionType = 'Soft deletion';

            $message =
                'User account deleted successfully. '
                . 'Historical records have been preserved.';

        } else {

            $stmt = $pdo->prepare(
                "DELETE FROM users
                 WHERE user_id = ?"
            );

            $stmt->execute([$targetId]);

            $stmt->closeCursor();

            $deletionType = 'Permanent deletion';

            $message =
                'User account permanently deleted successfully.';
        }


        /*
        |--------------------------------------------------------------------------
        | RECORD AUDIT TRAIL
        |--------------------------------------------------------------------------
        */

        $stmt = $pdo->prepare(
            "INSERT INTO audit_trail
            (
                user_id,
                action,
                module_name,
                record_ref,
                details
            )
            VALUES (?, ?, ?, ?, ?)"
        );

        $stmt->execute([

            uid(),

            'Deleted user',

            'Users',

            $target['username'],

            json_encode([

                'deleted_user_id' => $targetId,

                'full_name' => $target['full_name'],

                'deletion_type' => $deletionType,

                'historical_records_preserved' => true

            ], JSON_THROW_ON_ERROR)

        ]);

        $stmt->closeCursor();


        /*
        |--------------------------------------------------------------------------
        | COMMIT TRANSACTION
        |--------------------------------------------------------------------------
        */

        $pdo->commit();

    } catch (Throwable $e) {

        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        error_log($e->getMessage());

        out([
            'error' => $e instanceof RuntimeException
                && !($e instanceof PDOException)
                ? $e->getMessage()
                : 'Unable to delete user account.'
        ], 400);

        exit;
    }

    out([
        'ok' => true,
        'deletion_type' => $deletionType,
        'message' => $message
    ]);

    exit;
}



    /*
    |--------------------------------------------------------------------------
    | PROFILE
    |--------------------------------------------------------------------------
    */

    if (
        $action ===
        'profile'
    ) {

        $stmt =
            $pdo->prepare(
                'SELECT
                    u.full_name,
                    u.username,
                    u.email,
                    u.contact_no,
                    u.address,
                    u.is_active,
                    r.role_name

                 FROM users u

                 JOIN roles r
                 ON r.role_id =
                    u.role_id

                 WHERE u.user_id = ?'
            );


        $stmt->execute([
            uid()
        ]);


        out([
            'user' =>
                $stmt->fetch()
        ]);
    }


    /*
    |--------------------------------------------------------------------------
    | UPDATE PROFILE
    |--------------------------------------------------------------------------
    */

    if (
        $action ===
        'update_profile'
        &&
        $_SERVER[
            'REQUEST_METHOD'
        ] === 'POST'
    ) {

        $input =
            data();


        $stmt =
            $pdo->prepare(
                'UPDATE users
                 SET
                    full_name = ?,
                    email = ?,
                    contact_no = ?,
                    address = ?
                 WHERE user_id = ?'
            );


        $stmt->execute([

            $input[
                'full_name'
            ],

            $input[
                'email'
            ]
            ?? null,

            $input[
                'contact_no'
            ]
            ?? null,

            $input[
                'address'
            ]
            ?? null,

            uid()
        ]);


        $_SESSION[
            'full_name'
        ] =
            $input[
                'full_name'
            ];


        audit(
            $pdo,
            'Updated profile',
            'Profile'
        );


        out([
            'ok' => true
        ]);
    }


    /*
    |--------------------------------------------------------------------------
    | CHANGE PASSWORD
    |--------------------------------------------------------------------------
    */

    if (
        $action ===
        'change_password'
        &&
        $_SERVER[
            'REQUEST_METHOD'
        ] === 'POST'
    ) {

        $input =
            data();


        $stmt =
            $pdo->prepare(
                'SELECT password_hash
                 FROM users
                 WHERE user_id = ?'
            );


        $stmt->execute([
            uid()
        ]);


        $passwordHash =
            $stmt->fetchColumn();


        if (
            !password_verify(
                $input[
                    'current_password'
                ]
                ?? '',
                $passwordHash
            )
        ) {
            throw new Exception(
                'Current password is incorrect'
            );
        }


        if (
            strlen(
                $input[
                    'new_password'
                ]
                ?? ''
            ) < 8
        ) {
            throw new Exception(
                'New password must be at least 8 characters'
            );
        }


        $stmt =
            $pdo->prepare(
                'UPDATE users
                 SET password_hash = ?
                 WHERE user_id = ?'
            );


        $stmt->execute([

            password_hash(
                $input[
                    'new_password'
                ],
                PASSWORD_DEFAULT
            ),

            uid()
        ]);


        audit(
            $pdo,
            'Changed password',
            'Profile'
        );


        out([
            'ok' => true
        ]);
    }


    /*
    |--------------------------------------------------------------------------
    | AUDIT TRAIL
    |--------------------------------------------------------------------------
    */

    if (
        $action ===
        'audit'
    ) {

        if (!is_admin()) {
            deny();
        }


        out(
            $pdo
                ->query(
                    'SELECT
                        a.*,
                        u.full_name

                     FROM audit_trail a

                     LEFT JOIN users u
                     ON u.user_id =
                        a.user_id

                     ORDER BY a.created_at DESC

                     LIMIT 300'
                )
                ->fetchAll()
        );
    }


  /*
|--------------------------------------------------------------------------
| REPORT
|--------------------------------------------------------------------------
*/

if (
    $action ===
    'report'
) {

    if (!is_admin()) {
        deny();
    }


    /*
    |--------------------------------------------------------------------------
    | SUMMARY
    |--------------------------------------------------------------------------
    */

    $summaryStmt =
        $pdo->query(
            "SELECT

                COUNT(*) AS total,

                SUM(
                    CASE
                        WHEN status = 'Resolved'
                        THEN 1
                        ELSE 0
                    END
                ) AS resolved,

                SUM(
                    CASE
                        WHEN status NOT IN
                        (
                            'Resolved',
                            'Dismissed'
                        )
                        THEN 1
                        ELSE 0
                    END
                ) AS active

             FROM complaints"
        );


    $summary =
        $summaryStmt->fetch();


    /*
    |--------------------------------------------------------------------------
    | STATUS
    |--------------------------------------------------------------------------
    */

    $statusStmt =
        $pdo->query(
            "SELECT
                status,
                COUNT(*) AS total

             FROM complaints

             GROUP BY status

             ORDER BY
                FIELD(
                    status,
                    'Pending',
                    'Under Review',
                    'Scheduled for Hearing',
                    'Under Mediation',
                    'Resolved',
                    'Dismissed'
                )"
        );


    $status =
        $statusStmt->fetchAll();


    /*
    |--------------------------------------------------------------------------
    | MONTHLY COMPLAINT VOLUME
    |--------------------------------------------------------------------------
    */

    $monthlyStmt =
        $pdo->query(
            "SELECT

                DATE_FORMAT(
                    created_at,
                    '%Y-%m'
                ) AS month,

                COUNT(*) AS total

             FROM complaints

             WHERE created_at >=
                DATE_SUB(
                    DATE_FORMAT(
                        CURDATE(),
                        '%Y-%m-01'
                    ),
                    INTERVAL 5 MONTH
                )

             GROUP BY
                DATE_FORMAT(
                    created_at,
                    '%Y-%m'
                )

             ORDER BY month"
        );


    $monthlyRows =
        $monthlyStmt->fetchAll();


    /*
    |--------------------------------------------------------------------------
    | DETAILED COMPLAINT LIST
    |--------------------------------------------------------------------------
    */

    $complaintStmt =
        $pdo->query(
            "SELECT

                c.tracking_code,

                c.title,

                c.status,

                c.created_at,

                c.hearing_date,

                c.settlement_date,

                r.full_name
                    AS resident_name,

                cc.category_name

             FROM complaints c

             INNER JOIN residents r
             ON r.resident_id =
                c.resident_id

             LEFT JOIN complaint_categories cc
             ON cc.category_id =
                c.category_id

             ORDER BY
                c.created_at DESC"
        );


    $complaints =
        $complaintStmt->fetchAll();


    /*
    |--------------------------------------------------------------------------
    | FORMAT MONTH LABELS
    |--------------------------------------------------------------------------
    */

    $monthly = [];

    foreach ($monthlyRows as $row) {

        $date =
            DateTime::createFromFormat(
                'Y-m',
                $row['month']
            );

        $monthly[] = [

            'month' =>
                $row['month'],

            'label' =>
                $date
                    ? $date->format('M')
                    : $row['month'],

            'total' =>
                (int) $row['total']

        ];

    }


    /*
    |--------------------------------------------------------------------------
    | FORMAT COMPLAINT DATE
    |--------------------------------------------------------------------------
    */

    foreach ($complaints as &$complaint) {

        $reportDate =
            $complaint['hearing_date']
            ?: $complaint['settlement_date']
            ?: $complaint['created_at'];


        if ($reportDate) {

            $date =
                new DateTime(
                    $reportDate
                );

            $complaint['report_date'] =
                $date->format(
                    'Y-m-d h:i A'
                );

        } else {

            $complaint['report_date'] = '';

        }

    }

    unset($complaint);


    /*
    |--------------------------------------------------------------------------
    | OUTPUT
    |--------------------------------------------------------------------------
    */

    out([

        'summary' => [

            'total' =>
                (int) ($summary['total'] ?? 0),

            'resolved' =>
                (int) ($summary['resolved'] ?? 0),

            'active' =>
                (int) ($summary['active'] ?? 0)

        ],

        'status' =>
            $status,

        'monthly' =>
            $monthly,

        'complaints' =>
            $complaints

    ]);

}


    /*
    |--------------------------------------------------------------------------
    | UNKNOWN ACTION
    |--------------------------------------------------------------------------
    */

    out([
        'error' =>
            'Unknown action'
    ], 404);


}


/*
|--------------------------------------------------------------------------
| ERROR HANDLER
|--------------------------------------------------------------------------
*/

catch (Throwable $e) {

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }


    out([
        'error' =>
            $e->getMessage()
    ], 400);
}