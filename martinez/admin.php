<?php
declare(strict_types=1);

function admin(string $route,array $b): array {
    global $cfg,$mode;
    session_name('dm_admin');
    $started=session_start(['use_strict_mode'=>1,'cookie_httponly'=>true,'cookie_samesite'=>'Strict',
        'cookie_secure'=>str_starts_with($cfg['url'],'https://')]);
    ensure($started,'No se pudo iniciar la sesión de PHP',503);
    if ($route==='admin/login') {
        $user=field($b,'user',80);
        $hash=$cfg['admins'][$user]??'';
        $password=$b['password']??'';
        ensure(is_string($password)&&strlen($password)<=72 && $hash && password_verify($password,$hash),'Acceso denegado',401);
        session_regenerate_id(true);
        $_SESSION=['user'=>$user,'hash'=>$hash,'mode'=>$mode,'last'=>time(),'token'=>bin2hex(random_bytes(32))];
        return ['token'=>$_SESSION['token']];
    }
    ensure(isset($_SESSION['token']) && hash_equals($_SESSION['token'],$_SERVER['HTTP_X_ADMIN_TOKEN']??'')
        && $_SESSION['mode']===$mode && $_SESSION['last']>time()-1800
        && ($_SESSION['hash']===($cfg['admins'][$_SESSION['user']]??null)),'Inicia sesión de nuevo',401);
    $_SESSION['last']=time();
    if ($route==='admin/logout') {
        $_SESSION=[];
        session_destroy();
        return ['ok'=>true];
    }
    session_write_close();
    switch ($route) {
        case 'admin':
        case 'admin/orders':
            break;
        case 'admin/visibility':
            setProductVisibility($b['id']??null,$b['active']??null);
            break;
        case 'admin/delete-product':
            deleteProduct($b['id']??null);
            break;
        case 'admin/product':
            $image=field($b,'image',1000,false);
            $localPhoto=preg_match('~^demo/[0-9]{2}\.jpg$~D',$image) && is_file(dirname($_SERVER['SCRIPT_FILENAME']).'/'.$image);
            ensure(!$image || $localPhoto || (filter_var($image,FILTER_VALIDATE_URL)&&str_starts_with($image,'https://')),'Imagen HTTPS inválida');
            $price=$b['price']??null;
            $stock=$b['stock']??null;
            ensure(is_int($price)&&$price>=1000&&$price<=99999999&&is_int($stock)&&$stock>=0&&$stock<=100000);
            $args=[field($b,'name',100),field($b,'description',500,false),$image,$price,$stock,(int)!empty($b['active']),$mode];
            if (isset($b['id'])) {
                ensure(is_int($b['id'])&&is_int($b['previousStock']??null));
                $args[]=$b['id'];
                $args[]=$b['previousStock'];
                $q=query('UPDATE dm_products SET name=?,description=?,image=?,price=?,stock=?,active=? WHERE shop=? AND id=? AND stock=?',$args);
                ensure($q->rowCount()===1,'Recarga el panel. Cambió el inventario.',409);
            } else query('INSERT INTO dm_products(name,description,image,price,stock,active,shop) VALUES(?,?,?,?,?,?,?)',$args);
            break;
        case 'admin/content':
            $fee=$b['shipping']??null;
            ensure($fee===null||(is_int($fee)&&$fee>=0&&$fee<=9999900));
            query('UPDATE dm_content SET hero=?,shipping=? WHERE shop=?',[field($b,'hero',350,false),$fee,$mode]);
            break;
        case 'admin/resend':
            ensure($mode==='live','El envío de correo está desactivado');
            checkTransferConfig();
            $id=field($b,'id',32);
            $recipient=$b['recipient']??'customer';
            ensure(in_array($recipient,['customer','seller'],true));
            ensure(query("SELECT id FROM dm_orders WHERE id=? AND shop=?",[$id,$mode])->fetch(),'Pedido desconocido',404);
            ensure(notifyOrder($id,$recipient==='seller'),'Falló el reenvío. Revisa SMTP.',502);
            break;
        case 'admin/confirm':
            $id=field($b,'id',32);
            ensure(query("UPDATE dm_orders SET status='pagado' WHERE id=? AND shop=? AND status='pendiente'",[$id,$mode])->rowCount()===1,'El pedido ya no está pendiente',409);
            if ($mode==='live') notifyOrder($id);
            break;
        case 'admin/release':
            releaseOrder(field($b,'id',32));
            break;
        case 'admin/ship':
        case 'admin/deliver':
            $id=field($b,'id',32);
            $order=query('SELECT status,delivery FROM dm_orders WHERE id=? AND shop=?',[$id,$mode])->fetch();
            ensure($order,'Pedido desconocido',404);
            $delivery=json_decode($order['delivery'],true);
            $ready=in_array($order['status'],['pagado','simulado'],true);
            if ($route==='admin/ship') {
                ensure($ready && $delivery['method']==='envio');
                $delivery['tracking']=field($b,'tracking',160);
                $status='enviado';
            } else {
                ensure($order['status']==='enviado'||($ready&&$delivery['method']==='recoger'));
                $status='entregado';
            }
            ensure(query('UPDATE dm_orders SET status=?,delivery=? WHERE id=? AND status=?',
                [$status,json_encode($delivery),$id,$order['status']])->rowCount()===1,'El pedido cambió',409);
            if ($mode==='live') notifyOrder($id);
            break;
        default: throw new RequestError('Ruta desconocida',404);
    }
    return catalog(true,(array)($b['paging']??[]));
}

function setProductVisibility(mixed $id,mixed $active): void {
    global $mode;
    ensure(is_int($id) && $id>0 && is_bool($active));
    $updated=query('UPDATE dm_products SET active=? WHERE id=? AND shop=?',[(int)$active,$id,$mode]);
    ensure($updated->rowCount()===1,'Producto no disponible. Actualiza el inventario.',409);
}

function deleteProduct(mixed $id): void {
    global $mode,$db;
    ensure(is_int($id) && $id>0);
    $db->beginTransaction();
    // El checkout bloquea la misma fila antes de reservar unidades.
    ensure(query('SELECT id FROM dm_products WHERE id=? AND shop=? FOR UPDATE',[$id,$mode])->fetchColumn(),
        'Producto no encontrado.',404);
    $pending=query("SELECT items FROM dm_orders WHERE shop=? AND status='pendiente'",[$mode]);
    while (($items=$pending->fetchColumn())!==false) {
        foreach (json_decode($items,true,512,JSON_THROW_ON_ERROR) as $item) {
            ensure((int)$item['id']!==$id,'Hay pedidos pendientes con este producto. Puedes ocultarlo mientras se resuelven.',409);
        }
    }
    query('DELETE FROM dm_products WHERE id=? AND shop=?',[$id,$mode]);
    $db->commit();
}
