<?php

require_once __DIR__ . '/config.php';

define('SESSION_TIMEOUT', 900);
define('SESSION_WARNING', 60);


/*
|--------------------------------------------------------------------------
| END SESSION
|--------------------------------------------------------------------------
*/

function end_session(string $reason = ''): void {

    session_unset();
    session_destroy();

    $loginUrl = 'login/login.php';

    if ($reason !== '') {
        $loginUrl .= '?' . $reason . '=1';
    }

    if (basename($_SERVER['SCRIPT_NAME']) === 'api.php') {

        http_response_code(401);

        header('Content-Type: application/json');

        echo json_encode([
            'error' => 'Your session has ended.',
            'session_expired' => true,
            'redirect' => $loginUrl
        ]);

        exit;
    }

    header('Location: ' . $loginUrl);
    exit;
}


/*
|--------------------------------------------------------------------------
| REQUIRE LOGIN
|--------------------------------------------------------------------------
*/

function require_login(): void {

    global $pdo;

    if (empty($_SESSION['user_id'])) {
        end_session();
    }

    $lastActivity = (int) (
        $_SESSION['last_activity'] ?? 0
    );

    if (time() - $lastActivity >= SESSION_TIMEOUT) {
        end_session('expired');
    }

    $stmt = $pdo->prepare(
        'SELECT is_active
         FROM users
         WHERE user_id = ?'
    );

    $stmt->execute([
        (int) $_SESSION['user_id']
    ]);

    $account = $stmt->fetch();

    $stmt->closeCursor();

    if (
        !$account ||
        (int) $account['is_active'] !== 1
    ) {
        end_session('deactivated');
    }
}


/*
|--------------------------------------------------------------------------
| SESSION ACTIVITY
|--------------------------------------------------------------------------
*/

function refresh_session_activity(): void {

    require_login();

    $_SESSION['last_activity'] = time();
}


function session_remaining(): int {

    return max(
        0,
        SESSION_TIMEOUT - (
            time() - (int) (
                $_SESSION['last_activity'] ?? 0
            )
        )
    );
}


/*
|--------------------------------------------------------------------------
| CURRENT USER
|--------------------------------------------------------------------------
*/

function user(): array {

    return [
        'user_id' => (int) ($_SESSION['user_id'] ?? 0),
        'full_name' => $_SESSION['full_name'] ?? '',
        'username' => $_SESSION['username'] ?? '',
        'role_name' => $_SESSION['role_name'] ?? ''
    ];
}


/*
|--------------------------------------------------------------------------
| USER ROLES
|--------------------------------------------------------------------------
*/

function role(): string {

    return $_SESSION['role_name'] ?? '';
}


function is_admin(): bool {

    return role() === 'Admin';
}


function is_secretary(): bool {

    return role() === 'Secretary';
}


function is_officer(): bool {

    return role() === 'Officer';
}