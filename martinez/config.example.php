<?php
// Copia este archivo como config.php en la carpeta privada martinez.
return [
    'dsn' => 'mysql:host=localhost;dbname=CUENTA_tienda;charset=utf8mb4',
    'user' => 'CUENTA_usuario',
    'password' => '',
    'url' => 'https://laboratoriodieselmartinez.com',
    'mode' => 'demo', // demo o live
    'admins' => [
        'admin' => '', // hash generado con password_hash, nunca la contraseña
    ],
    // WhatsApp en formato internacional, solo dígitos. Para México, 52 + 10 dígitos.
    'seller_name' => 'Laboratorio Diesel Martínez',
    'seller_email' => '',
    'whatsapp' => '528117648835',
    'bank' => '',
    'beneficiary' => '',
    'clabe' => '',
    // En live se requieren credenciales de correo SMTPS en el puerto 465.
    'smtp_host' => '',
    'smtp_user' => '',
    'smtp_password' => '',
];
