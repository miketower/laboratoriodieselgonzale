<?php
// Copia este archivo como config.php en la carpeta privada martinez.
return [
    'dsn' => 'mysql:host=localhost;dbname=CUENTA_tienda;charset=utf8mb4',
    'user' => 'CUENTA_usuario',
    'password' => '',
    'url' => 'https://laboratoriodieselmartinez.com',
    'mode' => 'demo', // demo, sandbox o live
    'admins' => [
        'admin' => '', // hash generado con password_hash, nunca la contraseña
    ],
    'mp_token' => '',
    'mp_secret' => '',
    // Opcional. Envío de confirmaciones por SMTPS en puerto 465.
    'smtp_host' => '',
    'smtp_user' => '',
    'smtp_password' => '',
];
