<?php
// Ejecutar exclusivamente sobre una base vacía de prueba con instalacion.sql recién importado.
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
function verify($ok,string $label): void {
    if (!$ok) throw new Exception($label);
    echo "OK $label\n";
}
class RequestError extends RuntimeException {}
function ensure($ok,string $msg='Datos inválidos',int $status=400): void {
    if (!$ok) throw new RequestError($msg,$status);
}
function rejected(callable $fn,int $code): bool {
    global $db;
    try {$fn();} catch (RequestError $e) {
        if ($db->inTransaction()) $db->rollBack();
        return $e->getCode()===$code;
    }
    return false;
}
$dsn=getenv('TEST_DSN');
verify($dsn && preg_match('/dbname=\w+_test(;|$)/',$dsn),'Base de prueba con sufijo _test');
$db=new PDO($dsn,getenv('TEST_USER'),(string)getenv('TEST_PASSWORD'),[PDO::ATTR_EMULATE_PREPARES=>false]);
require __DIR__.'/../martinez/store.php';
require __DIR__.'/../martinez/payments.php';
$mode='demo';
verify(count(catalog(false)['products'])===3,'Catálogo de ejemplo');
$body=['email'=>'demo@example.com','delivery'=>['method'=>'recoger','phone'=>'8100000000','name'=>'Demo'],
    'shipping'=>0,'items'=>[['id'=>1,'price'=>325000,'qty'=>4]]];
$bad=$body;
$bad['items'][0]['price']=1;
verify(rejected(fn()=>checkout($bad),409),'Precio alterado rechazado');
$bad=$body;
$bad['items'][]=['id'=>2,'qty'=>20,'price'=>45000];
verify(rejected(fn()=>checkout($bad),409)&&catalog(false)['products'][0]['stock']===4,'Rollback si falla otra línea');
$id=checkout($body)['id'];
verify(rejected(fn()=>checkout($body),409),'Sin sobreventa');
verify(query('SELECT total FROM dm_orders WHERE id=?',[$id])->fetchColumn()===1300000,'Total en centavos');
$mode='sandbox';
verify(!catalog(false)['products'],'Aislamiento entre modos');
$cfg=['url'=>'https://example.com','mp_secret'=>bin2hex(random_bytes(24))];
$_GET['data_id']='123';
$_SERVER['HTTP_X_REQUEST_ID']='request';
$_SERVER['HTTP_X_SIGNATURE']='ts=123,v1=bad';
verify(rejected(fn()=>webhook(),401),'Firma falsa rechazada');
query("INSERT INTO dm_products(shop,name,description,image,stock,price,active) VALUES('sandbox','Pieza','','',1,325000,1)");
$body['items'][0]['id']=(int)$db->lastInsertId();
$body['items'][0]['qty']=1;
$body['delivery']=['method'=>'envio','street'=>'A','city'=>'Monterrey','district'=>'Centro','state'=>'NL','zip'=>'64000']+$body['delivery'];
query("UPDATE dm_content SET shipping=10000 WHERE shop='sandbox'");
verify(rejected(fn()=>checkout($body),409),'Tarifa de envío alterada rechazada');
$body['shipping']=10000;
verify(rejected(fn()=>checkout($body),502)&&catalog(false)['products'][0]['stock']===1,'Recuperación de inventario si falla el proveedor');

function mercado(string $path,?array $body=null):array {
    global $cfg,$payment;
    ensure(!empty($cfg['mp_token']));
    if ($path==='checkout/preferences') {
        verify($body['items'][1]['unit_price']==100,'Tarifa de envío en preferencia');
        return ['id'=>'pref','sandbox_init_point'=>'https://sandbox.mercadopago.com.mx/test'];
    }
    return $payment;
}
$cfg['mp_token']='mock';
checkout($body);
$id=query("SELECT id FROM dm_orders WHERE status='pendiente'")->fetchColumn();
$payment=['id'=>123,'live_mode'=>false,'external_reference'=>$id,'currency_id'=>'MXN','status'=>'approved','transaction_amount'=>1];
$_SERVER['HTTP_X_SIGNATURE']='ts=123,v1='.hash_hmac('sha256','id:123;request-id:request;ts:123;',$cfg['mp_secret']);
verify(rejected(fn()=>webhook(),400),'Pago con importe distinto rechazado');
$payment['transaction_amount']=3350;
webhook();
webhook();
verify(query('SELECT status FROM dm_orders WHERE id=?',[$id])->fetchColumn()==='pagado'&&catalog(false)['products'][0]['stock']===0,'Confirmación repetida sin doble descuento');
