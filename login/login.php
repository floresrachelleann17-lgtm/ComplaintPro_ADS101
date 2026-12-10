<?php
require_once __DIR__ . '/../config.php';

if (!empty($_SESSION['user_id'])) {
    header('Location: ../index.php');
    exit;
}

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    $u = trim($_POST['username'] ?? '');
    $p = $_POST['password'] ?? '';

    $st = $pdo->prepare(
        'SELECT u.*, r.role_name
         FROM users u
         JOIN roles r ON r.role_id = u.role_id
         WHERE u.username = ?
         AND u.is_active = 1'
    );

    $st->execute([$u]);
    $row = $st->fetch();

    if ($row && password_verify($p, $row['password_hash'])) {

        session_regenerate_id(true);

        $_SESSION = [
            'user_id' => $row['user_id'],
            'full_name' => $row['full_name'],
            'username' => $row['username'],
            'role_name' => $row['role_name'],
            'last_activity' => time()
        ];

        try {

            $audit = $pdo->prepare(
                'INSERT INTO audit_trail
                (user_id, action, module_name, record_ref, details)
                VALUES (?, ?, ?, ?, ?)'
            );

            $audit->execute([
                $row['user_id'],
                'Logged in',
                'Authentication',
                $row['username'],
                json_encode([
                    'role' => $row['role_name'],
                    'result' => 'Successful'
                ])
            ]);

        } catch (Throwable $e) {
            error_log('Login audit recording failed.');
        }

        header('Location: ../index.php');
        exit;
    }

    $error = 'Invalid username or password.';

    try {

        $audit = $pdo->prepare(
            'INSERT INTO audit_trail
            (user_id, action, module_name, record_ref, details)
            VALUES (?, ?, ?, ?, ?)'
        );

        $audit->execute([
            null,
            'Failed login',
            'Authentication',
            '',
            json_encode([
                'result' => 'Invalid credentials'
            ])
        ]);

    } catch (Throwable $e) {
        error_log('Failed login audit recording failed.');
    }
}
?>

<!doctype html>
<html lang="en">

<head>

    <meta charset="utf-8">

    <meta name="viewport"
          content="width=device-width, initial-scale=1">

    <title>ComplaintPro Login</title>

    <link rel="icon"
          type="image/jpeg"
          href="../images/logo.jpg?v=3">

    <link rel="stylesheet"
          href="../assets/app.css">

    <style>

        /* PAGE BACKGROUND */

        body.login-body {
            margin: 0;
            min-height: 100vh;
            box-sizing: border-box;

            display: flex;
            justify-content: center;
            align-items: center;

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


        /* COMPACT LOGIN CARD */

        .login-body .login-card {
            width: 100%;
            max-width: 360px;
            box-sizing: border-box;

            margin: 0;
            padding: 24px 28px;

            background: rgba(255, 255, 255, 0.97);

            border: 1px solid rgba(255, 255, 255, 0.5);
            border-radius: 14px;

            box-shadow:
                0 12px 35px rgba(0, 0, 0, 0.22);
        }


        /* LOGO AND HEADER */

        .login-header {
            text-align: center;
            margin-bottom: 20px;
        }

        .login-logo {
            display: block;

            width: 75px;
            height: 75px;

            object-fit: contain;
            border-radius: 50%;

            margin: 0 auto 10px;
        }

        .login-body .login-header h1 {
            margin: 0 0 6px;

            font-size: 28px;
            font-weight: 700;

            color: #205a39;
            letter-spacing: -0.5px;
        }

        .login-header h1 span {
            color: #70a55b;
        }

        .login-body .login-header p {
            margin: 0;

            font-size: 13px;
            line-height: 1.4;

            color: #64748b;
        }


        /* INPUT FIELDS */

        .login-body .login-card label {
            display: block;

            margin-bottom: 12px;

            color: #334155;

            font-size: 13px;
            font-weight: 600;
        }

        .login-body .login-card input {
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

            outline: none;

            transition:
                border-color 0.2s,
                box-shadow 0.2s;
        }

        .login-body .login-card input:focus {
            border-color: #70a55b;

            box-shadow:
                0 0 0 3px rgba(112, 165, 91, 0.15);
        }


        /* PASSWORD FIELD */

        .login-body .pw {
            display: flex;
            align-items: center;
            gap: 7px;
        }

        .login-body .pw input {
            flex: 1;
            min-width: 0;
        }

        .login-body .pw button {
            height: 38px;

            margin-top: 5px;
            padding: 0 12px;

            background: #edf2ee;
            color: #205a39;

            border: 1px solid #dbe5dd;
            border-radius: 7px;

            font-size: 12px;
            font-weight: 600;

            cursor: pointer;
        }

        .login-body .pw button:hover {
            background: #dfeade;
        }


        /* LOGIN BUTTON */

        .login-body .login-card .btn {
            display: block;

            width: 100%;
            height: 40px;

            margin-top: 5px;

            border: none;
            border-radius: 7px;

            background: #205a39;
            color: #ffffff;

            font-size: 13px;
            font-weight: 600;

            cursor: pointer;

            transition: background 0.2s;
        }

        .login-body .login-card .btn:hover {
            background: #17472c;
        }


        /* ERROR MESSAGE */

        .login-body .login-card .error {
            margin-bottom: 12px;
            padding: 10px;

            background: #fef2f2;
            color: #b91c1c;

            border: 1px solid #fecaca;
            border-radius: 7px;

            font-size: 12px;
        }


        /* TRACKING LINK */

        .login-footer {
            margin-top: 16px;
            padding-top: 14px;

            border-top: 1px solid #e2e8f0;

            text-align: center;
        }

        .login-body .login-footer p {
            margin: 0 0 5px;

            color: #64748b;

            font-size: 12px;
        }

        .login-footer a {
            display: inline-block;

            color: #205a39;

            font-size: 13px;
            font-weight: 600;

            text-decoration: none;
        }

        .login-footer a:hover {
            color: #70a55b;
            text-decoration: underline;
        }


        /* MOBILE RESPONSIVE */

        @media (max-width: 480px) {

            body.login-body {
                padding: 16px;
                background-attachment: scroll;
            }

            .login-body .login-card {
                padding: 22px;
            }

            .login-logo {
                width: 65px;
                height: 65px;
            }

            .login-body .login-header h1 {
                font-size: 26px;
            }

        }

    </style>

</head>

<body class="login-body">

<form class="login-card" method="post">

    <div class="login-header">

        <img
            src="../images/logo.jpg"
            alt="Barangay Kingking Logo"
            class="login-logo"
        >

        <h1>Complaint<span>Pro</span></h1>

        <p>
            Barangay Kingking<br>
            Complaint Management System
        </p>

    </div>


    <?php if ($error): ?>

        <div class="error">
            <?= h($error) ?>
        </div>

    <?php endif; ?>


    <label for="username">

        Username

        <input
            id="username"
            name="username"
            placeholder="Enter your username"
            autocomplete="username"
            required
            autofocus
        >

    </label>


    <label for="pw">Password</label>

    <div class="pw" style="margin-top:-12px; margin-bottom:12px;">

        <input
            id="pw"
            type="password"
            name="password"
            placeholder="Enter your password"
            autocomplete="current-password"
            required
        >

        <button
            type="button"
            id="togglePassword"
            onclick="togglePasswordVisibility()"
        >
            Show
        </button>

    </div>


    <button type="submit" class="btn">
        Login
    </button>


    <div class="login-footer">

        <p>Already have a tracking code?</p>

        <a href="../resident-portal/index.php">
            Track a complaint &rarr;
        </a>

    </div>

</form>


<script>

    function togglePasswordVisibility() {

        const password = document.getElementById('pw');

        const button =
            document.getElementById('togglePassword');

        if (password.type === 'password') {

            password.type = 'text';
            button.textContent = 'Hide';

        } else {

            password.type = 'password';
            button.textContent = 'Show';

        }

    }

</script>

</body>
</html>