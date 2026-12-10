<?php

require_once __DIR__ . '/../config.php';

if (!empty($_SESSION['user_id'])) {

    try {

        $stmt = $pdo->prepare(
            'INSERT INTO audit_trail
            (user_id, action, module_name, record_ref, details)
            VALUES (?, ?, ?, ?, ?)'
        );

        $stmt->execute([
            (int) $_SESSION['user_id'],
            'Logged out',
            'Authentication',
            $_SESSION['username'] ?? '',
            json_encode([
                'role' => $_SESSION['role_name'] ?? '',
                'result' => 'Successful'
            ])
        ]);

    } catch (Throwable $e) {
        error_log('Logout audit recording failed.');
    }
}

session_unset();
session_destroy();

header('Location: login.php');
exit;