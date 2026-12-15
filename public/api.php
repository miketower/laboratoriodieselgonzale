<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(array $data, int $status=200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
class RequestError extends RuntimeException {}
function ensure($ok, string $message='Datos inválidos', int $status=400): void {
    if (!$ok) throw new RequestError($message,$status);
}

try {
    $private=dirname(__DIR__).'/martinez';
    ensure(is_file("$private/config.php"),'Falta configurar la tienda.',503);
    $cfg=require "$private/config.php";
    $mode=$cfg['mode'];
    ensure(in_array($mode,['demo','sandbox','live'],true),'Modo inválido',503);
    $db=new PDO($cfg['dsn'],$cfg['user'],$cfg['password'],[
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES=>false,
        PDO::MYSQL_ATTR_FOUND_ROWS=>true,
    ]);
    require "$private/store.php";
    require "$private/mercado.php";
    require "$private/payments.php";
    require "$private/admin.php";
    $route=$_GET['route']??'';
    if ($_SERVER['REQUEST_METHOD']==='GET') {
        if ($route==='catalog') reply(catalog(false));
        if (preg_match('~^order/([a-f0-9]{32})$~D',$route,$m))
            reply(query('SELECT status,total FROM dm_orders WHERE shop=? AND id=?',[$mode,$m[1]])->fetch() ?: []);
        reply(['error'=>'Ruta desconocida'],404);
    }
    ensure($_SERVER['REQUEST_METHOD']==='POST', 'Método inválido',405);
    if ($route==='webhook') {
        webhook();
        reply(['received'=>true]);
    }
    ensure(str_starts_with($_SERVER['CONTENT_TYPE']??'','application/json'));
    $raw=file_get_contents('php://input',false,null,0,100001);
    ensure(strlen($raw)<=100000);
    $body=json_decode($raw,true,32);
    ensure(is_array($body));
    if ($route==='checkout') reply(checkout($body));
    reply(admin($route,$body));
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    if ($error instanceof RequestError) reply(['error'=>$error->getMessage()],$error->getCode());
    error_log('Martinez: '.get_class($error).' '.$error->getCode().' linea '.$error->getLine());
    reply(['error'=>'No se pudo procesar la solicitud. Revisa la configuración del servidor.'],500);
}
