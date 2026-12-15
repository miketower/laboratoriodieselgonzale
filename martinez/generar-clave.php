<?php
// Ejecutar con PHP en local o copiar temporalmente al sitio HTTPS antes de configurar.
if (PHP_SAPI !== 'cli') {
    header('Content-Type: text/plain; charset=UTF-8');
    header('Cache-Control: no-store');
    if (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS']==='off' || is_file(dirname(__DIR__).'/martinez/config.php')) {
        http_response_code(403);
        exit('Usa HTTPS antes de crear config.php o ejecuta este archivo con PHP en local.');
    }
}
$password=bin2hex(random_bytes(18));
echo "Guarda la contraseña en tu gestor de contraseñas. Cada ejecución genera otra pareja.\n";
echo "Contraseña del panel: $password\n";
echo "Copia solamente el hash a config.php, entre comillas simples.\n";
echo password_hash($password,PASSWORD_DEFAULT)."\n";
