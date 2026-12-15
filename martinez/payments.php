<?php
declare(strict_types=1);

function preference(string $id,array $products,int $shipping,string $email): array {
    global $cfg,$mode;
    $back=$cfg['url'].'/tienda.html?pedido='.$id;
    if ($shipping) $products[]=['id'=>'envio','name'=>'Envío nacional','price'=>$shipping,'qty'=>1];
    $items=array_map(fn($p)=>['id'=>(string)$p['id'],'title'=>$p['name'],'unit_price'=>$p['price']/100,
        'quantity'=>$p['qty'],'currency_id'=>'MXN'],$products);
    $pref=mercado('checkout/preferences',[
        'items'=>$items,'external_reference'=>$id,'payer'=>['email'=>$email],
        'back_urls'=>['success'=>$back,'pending'=>$back,'failure'=>$back.'&fallo=1'],
        'notification_url'=>$cfg['url'].'/api.php?route=webhook&source_news=webhooks',
        'auto_return'=>'approved','expires'=>true,
        'expiration_date_from'=>gmdate('c',time()-60),'expiration_date_to'=>gmdate('c',time()+3600)
    ]);
    $url=$pref[$mode==='sandbox'?'sandbox_init_point':'init_point']??'';
    ensure(!empty($pref['id']) && preg_match('~^https://(www|sandbox)\.mercadopago\.com(\.mx)?/~D',$url));
    query('UPDATE dm_orders SET preference=? WHERE id=?',[$pref['id'],$id]);
    return ['url'=>$url];
}

function webhook(): void {
    global $cfg,$mode,$db;
    // PHP convierte el punto de data.id en guion bajo.
    $pid=$_GET['data_id']??'';
    $rid=$_SERVER['HTTP_X_REQUEST_ID']??'';
    $parts=array_map('trim',explode(',',$_SERVER['HTTP_X_SIGNATURE']??''));
    ensure($mode!=='demo' && $cfg['mp_secret'] && preg_match('/^\d+$/D',$pid) && $rid);
    $ts='';
    foreach ($parts as $p) if (str_starts_with($p,'ts=')) $ts=substr($p,3);
    $mac=hash_hmac('sha256',"id:$pid;request-id:$rid;ts:$ts;",$cfg['mp_secret']);
    ensure($ts && array_filter($parts,fn($p)=>hash_equals("v1=$mac",$p)),'Firma inválida',401);
    $payment=mercado('v1/payments/'.$pid);
    ensure((string)$payment['id']===$pid && $payment['live_mode']===($mode==='live'));
    $id=$payment['external_reference']??'';
    $db->beginTransaction();
    $order=query('SELECT * FROM dm_orders WHERE shop=? AND id=? FOR UPDATE',[$mode,$id])->fetch();
    $notify=false;
    if ($order && $order['preference']) {
        ensure($payment['currency_id']==='MXN' && (int)round($payment['transaction_amount']*100)===$order['total']);
        if ($payment['status']==='approved' && in_array($order['status'],['pendiente','cancelado'],true)) {
            $status=$order['status']==='pendiente'?'pagado':'revisar';
            query('UPDATE dm_orders SET status=?,payment=? WHERE id=?',[$status,$pid,$id]);
            $notify=$status==='pagado';
        } elseif (in_array($payment['status'],['refunded','charged_back'],true) && $order['payment']===$pid) {
            query("UPDATE dm_orders SET status='revisar' WHERE id=?",[$id]);
        }
    }
    $db->commit();
    if ($notify && $mode==='live') notifyCustomer($id);
}

function notifyCustomer(string $id): void {
    global $cfg;
    if (!$cfg['smtp_host']) return;
    try {
        $o=query('SELECT email,status,total,delivery FROM dm_orders WHERE id=?',[$id])->fetch();
        $from=$cfg['smtp_user'];
        $to=$o['email'];
        $d=json_decode($o['delivery'],true);
        $text='Pedido '.$id.' · '.$o['status'].' · $'.number_format($o['total']/100,2).' MXN';
        if (!empty($d['tracking'])) $text.="\nGuía: ".$d['tracking'];
        $msg="From: $from\r\nTo: $to\r\nSubject: Diesel Martinez - Pedido ".substr($id,0,8).
            "\r\nDate: ".date(DATE_RFC2822)."\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($text));
        $stream=fopen('php://temp','w+');
        fwrite($stream,$msg);
        rewind($stream);
        $h=curl_init('smtps://'.$cfg['smtp_host'].':465');
        curl_setopt_array($h,[CURLOPT_USERNAME=>$from,CURLOPT_PASSWORD=>$cfg['smtp_password'],CURLOPT_TIMEOUT=>8,
            CURLOPT_MAIL_FROM=>"<$from>",CURLOPT_MAIL_RCPT=>["<$to>"],CURLOPT_UPLOAD=>true,
            CURLOPT_INFILE=>$stream,CURLOPT_RETURNTRANSFER=>true]);
        if (curl_exec($h)===false) throw new RuntimeException();
    } catch (Throwable) {
        error_log('Martinez: fallo SMTP para pedido '.$id);
    }
}
