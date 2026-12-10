<?php

declare(strict_types=1);


/* =========================================
   PHP TIMEZONE
   ========================================= */

date_default_timezone_set('Asia/Manila');


/* =========================================
   DATABASE CONFIGURATION
   ========================================= */

$host = '127.0.0.1';
$db = 'complaintpro';
$user = 'root';
$pass = '';


/* =========================================
   PRIVATE ENCRYPTION CONFIGURATION
   ========================================= */

$secretFile = 'C:/xampp/private/complaintpro_secret.php';

if (!is_readable($secretFile)) {

    throw new RuntimeException(
        'Private encryption configuration is unavailable.'
    );
}

$secrets = require $secretFile;

if (
    !is_array($secrets)
    || !isset($secrets['encryption_key'])
    || !is_string($secrets['encryption_key'])
    || trim($secrets['encryption_key']) === ''
) {

    throw new RuntimeException(
        'Invalid encryption configuration.'
    );
}

$encryption_key = $secrets['encryption_key'];

unset($secrets);


/* =========================================
   DATABASE CONNECTION
   ========================================= */

$pdo = new PDO(
    "mysql:host=$host;dbname=$db;charset=utf8mb4",
    $user,
    $pass,
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,

        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,

        PDO::ATTR_EMULATE_PREPARES => false
    ]
);


/* =========================================
   DATABASE SESSION TIMEZONE
   ========================================= */

$pdo->exec("SET time_zone = '+08:00'");


/* =========================================
   SESSION CONFIGURATION
   ========================================= */

if (session_status() === PHP_SESSION_NONE) {

    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    session_start();
}


/* =========================================
   HTML ESCAPING
   ========================================= */

function h($v): string
{
    return htmlspecialchars(
        (string) $v,
        ENT_QUOTES,
        'UTF-8'
    );
}


/* =========================================
   ENCRYPTION
   ========================================= */

function enc($v): array
{
    global $encryption_key;

    $iv = random_bytes(16);

    $k = hash(
        'sha256',
        $encryption_key,
        true
    );

    $c = openssl_encrypt(
        (string) $v,
        'AES-256-CBC',
        $k,
        OPENSSL_RAW_DATA,
        $iv
    );

    if ($c === false) {

        throw new RuntimeException(
            'Encryption failed'
        );
    }

    return [
        base64_encode($c),
        base64_encode($iv)
    ];
}


/* =========================================
   DECRYPTION
   ========================================= */

function dec($c, $iv): string
{
    global $encryption_key;

    if (!$c || !$iv) {
        return '';
    }

    $k = hash(
        'sha256',
        $encryption_key,
        true
    );

    $x = openssl_decrypt(
        base64_decode($c),
        'AES-256-CBC',
        $k,
        OPENSSL_RAW_DATA,
        base64_decode($iv)
    );

    return $x === false ? '' : $x;
}