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
require __DIR__.'/../martinez/mail.php';
require __DIR__.'/../martinez/admin.php';
$mode='demo';
verify(count(catalog(false)['products'])===3,'Catálogo de ejemplo');
$body=['contacted'=>true,'email'=>'demo@example.com','delivery'=>['method'=>'recoger','phone'=>'8100000000','name'=>'Demo'],
    'shipping'=>0,'items'=>[['id'=>1,'price'=>325000,'qty'=>4]]];
$bad=$body;
$bad['items'][0]['price']=1;
verify(rejected(fn()=>checkout($bad),409),'Precio alterado rechazado');
$bad=$body;
$bad['items'][]=['id'=>2,'qty'=>20,'price'=>45000];
verify(rejected(fn()=>checkout($bad),409)&&catalog(false)['products'][0]['stock']===4,'Rollback si falla otra línea');
$bad=$body;
unset($bad['contacted']);
verify(rejected(fn()=>checkout($bad),400),'Contacto previo obligatorio');
setProductVisibility(1,false);
verify(count(catalog(false)['products'])===2 && count(catalog(true)['products'])===3,'Ocultar conserva el inventario');
verify(rejected(fn()=>checkout($body),409),'Un carrito anterior no puede comprar productos ocultos');
setProductVisibility(1,true);
$result=checkout($body);
$order=query('SELECT * FROM dm_orders')->fetch(PDO::FETCH_ASSOC);
verify($order['status']==='pendiente' && $order['total']===1300000,'Pedido pendiente en centavos');
verify($result['number']===orderNumber($order['id']) && str_contains($result['preview'],$result['number']) && !$result['sent'],'Vista previa sin envío');
verify(rejected(fn()=>checkout($body),409),'Sin sobreventa');
verify(rejected(fn()=>deleteProduct(1),409),'Pedido pendiente impide eliminar el producto');
setProductVisibility(1,false);
releaseOrder($order['id']);
setProductVisibility(1,true);
verify(rejected(fn()=>releaseOrder($order['id']),409)&&catalog(false)['products'][0]['stock']===4,'Cancelación sin duplicar stock');
$mode='live';
verify(rejected(fn()=>deleteProduct(3),404),'Protección entre tiendas');
$mode='demo';
deleteProduct(3);
verify(count(catalog(true)['products'])===2,'Eliminar retira el producto del inventario');
$body['delivery']+=['street'=>'A','city'=>'Monterrey','district'=>'Centro','state'=>'NL','zip'=>'64000'];
$body['delivery']['method']='envio';
verify(rejected(fn()=>checkout($body),409),'Tarifa incorrecta rechazada');
$body['shipping']=18000;
verify(str_contains(checkout($body)['preview'],'13,180.00'),'Total con envío');
$mode='live';
$cfg=[];
verify(rejected(fn()=>checkout($body),503),'Ventas bloqueadas sin configuración');
$cfg=['seller_name'=>'Vendedor de prueba','seller_email'=>'venta@example.com','whatsapp'=>'520000000000',
      'bank'=>'Banco de prueba','clabe'=>str_repeat('0',18),'beneficiary'=>'Titular de prueba'];
$text=messageFor($order);
foreach (array_merge(array_values($cfg),['comprobante','WhatsApp',$result['number'],'13,000.00']) as $value)
    verify(str_contains($text,$value),'Dato incluido en el correo');
verify(!str_contains(json_encode(catalog(false)),$cfg['clabe']),'Cuenta bancaria ausente del catálogo');
$cfg['smtp_user']='ventas@example.com';
$order['delivery']=json_encode(['name'=>'<Ana>','phone'=>'8112345678','method'=>'recoger']);
$html=orderHtml($order,false);
verify(str_contains($html,'&lt;Ana&gt;') && str_contains($html,'https://wa.me/'.$cfg['whatsapp']) &&
    str_contains($html,'Enviar comprobante') && str_contains($html,'martinez.jpeg'),'Plantilla con escape, logo y comprobante');
foreach ([false,true] as $sales) {
    $mime=orderEmail($order,$sales,true);
    $to=$sales?$cfg['seller_email']:$order['email'];
    verify(str_contains($mime,"To: $to\r\n") && str_contains($mime,'multipart/alternative') &&
        str_contains($mime,base64_encode(substr(messageFor($order,$sales),0,30))),'Correo multipart al destinatario correcto');
}
verify(str_contains(orderHtml($order,true),'8112345678') && !str_contains(orderHtml($order,true),$cfg['clabe']),'Aviso de ventas sin CLABE');
$order['status']='pagado';
verify(!str_contains(orderHtml($order,false),'Enviar comprobante'),'Pedido pagado sin solicitud de pago');
$owner='soporteyventa@outlook.com';
verify(orderRecipients($order,true)===[$cfg['seller_email'],$owner],'Ventas y propietario reciben el aviso');
verify(orderRecipients($order,false)===[$order['email']],'El correo del cliente no lleva copias');
verify(!str_contains(orderEmail($order,false),$owner) && !str_contains(orderHtml($order,false),$owner),'Copia privada fuera del correo del cliente');
$cfg['seller_email']=strtoupper($owner);
verify(count(orderRecipients($order,true))===1,'Sin duplicar el correo del propietario');
