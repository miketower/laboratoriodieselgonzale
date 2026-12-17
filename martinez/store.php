<?php
declare(strict_types=1);

function query(string $sql,array $params=[]): PDOStatement {
    global $db;
    $q=$db->prepare($sql);
    $q->execute($params);
    return $q;
}

function field(array $data,string $key,int $limit,bool $required=true): string {
    $s=$data[$key]??'';
    ensure(is_string($s) && (!$required || trim($s)!=='') && preg_match_all('/./us',$s)<=$limit);
    return trim($s);
}

function adminPage(string $table,int $requested): array {
    global $mode;
    $size=10;
    $total=(int)query("SELECT COUNT(*) FROM $table WHERE shop=?",[$mode])->fetchColumn();
    $pages=max(1,(int)ceil($total/$size));
    $page=max(1,min($requested,$pages));
    return compact('page','size','pages','total')+['offset'=>($page-1)*$size];
}

function catalog(bool $admin,array $paging=[]): array {
    global $mode;
    $content=query('SELECT hero,shipping FROM dm_content WHERE shop=?',[$mode])->fetch();
    $limit='';
    if ($admin && $paging) {
        $inventory=adminPage('dm_products',(int)($paging['products']??1));
        $orders=adminPage('dm_orders',(int)($paging['orders']??1));
        $limit=" LIMIT {$inventory['size']} OFFSET {$inventory['offset']}";
    }
    $products=query('SELECT id,name,description,image,price,stock,active FROM dm_products WHERE shop=?'.
        ($admin?'':' AND active=1') . ' ORDER BY id'.$limit,[$mode])->fetchAll();
    $result=['demo'=>$mode==='demo','mode'=>$mode,'products'=>$products,'seller'=>sellerContact()]+$content;
    if ($admin) {
        if ($paging) {
            $result['paging']=['products'=>$inventory,'orders'=>$orders];
            $limit=" LIMIT {$orders['size']} OFFSET {$orders['offset']}";
        }
        $result['orders']=query("SELECT id,DATE_FORMAT(created,'%Y-%m-%dT%H:%i:%sZ') AS created,email,items,total,status,delivery,shipping
            FROM dm_orders WHERE shop=? ORDER BY created DESC,id DESC$limit",[$mode])->fetchAll();
    }
    return $result;
}

function checkout(array $b): array {
    global $db,$mode,$cfg;
    ensure(($b['contacted']??false)===true,'Confirma que ya hablaste con el vendedor.');
    if ($mode==='live') checkTransferConfig();
    $email=field($b,'email',254);
    ensure(filter_var($email,FILTER_VALIDATE_EMAIL),'Correo inválido');
    $d=$b['delivery']??null;
    $method=$d['method']??'';
    ensure(in_array($method,['envio','recoger'],true),'Elige la entrega');
    $address=['method'=>$method,'name'=>field($d,'name',150),'phone'=>field($d,'phone',10)];
    ensure(preg_match('/^[0-9]{10}$/D',$address['phone']),'Teléfono inválido');
    $shipping=0;
    if ($method==='envio') {
        foreach (['street','district','city','state','zip'] as $k) $address[$k]=field($d,$k,150);
        ensure(preg_match('/^[0-9]{5}$/D',$address['zip']),'Código postal inválido');
        $shipping=query('SELECT shipping FROM dm_content WHERE shop=?',[$mode])->fetchColumn();
    }
    ensure(is_int($shipping) && ($b['shipping']??null)===$shipping,'Actualiza el costo de envío',409);
    $items=$b['items']??null;
    ensure(is_array($items) && count($items)>0 && count($items)<=50);
    $lines=[];
    foreach ($items as $item) {
        $id=$item['id']??null;
        $qty=$item['qty']??null;
        ensure(is_int($id) && !isset($lines[$id]) && is_int($qty) && $qty>=1 && $qty<=99);
        $lines[$id]=$item;
    }
    ksort($lines);
    $total=$shipping;
    $products=[];
    $db->beginTransaction();
    foreach ($lines as $pid=>$line) {
        $p=query('SELECT id,name,price,stock FROM dm_products WHERE id=? AND shop=? AND active=1 FOR UPDATE',[$pid,$mode])->fetch();
        ensure($p && $p['price']===($line['price']??null) && $p['stock']>=$line['qty'],'Actualiza el precio o la disponibilidad',409);
        query('UPDATE dm_products SET stock=stock-? WHERE id=?',[$line['qty'],$pid]);
        unset($p['stock']);
        $products[]=$p+['qty'=>$line['qty']];
        $total+=$line['qty']*$p['price'];
    }
    ensure($total<=99999999,'Importe demasiado alto');
    $id=bin2hex(random_bytes(16));
    query('INSERT INTO dm_orders(id,shop,created,email,items,total,status,delivery,shipping) VALUES(?,?,UTC_TIMESTAMP(),?,?,?,?,?,?)',
        [$id,$mode,$email,json_encode($products),$total,'pendiente',json_encode($address),$shipping]);
    $db->commit();
    $result=['number'=>orderNumber($id),'sent'=>false];
    if ($mode==='demo') {
        $result['preview']=messageFor(query('SELECT * FROM dm_orders WHERE id=?',[$id])->fetch());
    } else {
        $result['sent']=notifyOrder($id);
        notifyOrder($id,true,true);
    }
    return $result;
}

function releaseOrder(string $id): void {
    global $db,$mode;
    $db->beginTransaction();
    $o=query("SELECT items FROM dm_orders WHERE id=? AND shop=? AND status='pendiente' FOR UPDATE",[$id,$mode])->fetch();
    ensure($o,'El pedido ya no está pendiente',409);
    foreach (json_decode($o['items'],true) as $item)
        query('UPDATE dm_products SET stock=stock+? WHERE shop=? AND id=?',[$item['qty'],$mode,$item['id']]);
    query("UPDATE dm_orders SET status='cancelado' WHERE id=?",[$id]);
    $db->commit();
}
