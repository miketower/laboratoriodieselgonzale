<?php
declare(strict_types=1);

function orderNumber(string $id): string {
    return 'DM-'.strtoupper(substr($id,0,12));
}

function sellerContact(): array {
    global $cfg;
    $phone=trim($cfg['whatsapp']??'');
    return [
        'name'=>trim($cfg['seller_name']??'Laboratorio Diesel Martínez'),
        'email'=>filter_var($cfg['seller_email']??'',FILTER_VALIDATE_EMAIL)?:'',
        'phone'=>preg_match('/^[1-9][0-9]{9,14}$/D',$phone)?$phone:'',
    ];
}

function checkTransferConfig(): void {
    global $cfg;
    $c=sellerContact();
    ensure($c['name'] && $c['phone'] && $c['email'] && trim($cfg['bank']??'') &&
        trim($cfg['beneficiary']??'') && preg_match('/^[0-9]{18}$/D',$cfg['clabe']??'') &&
        !empty($cfg['smtp_host']) && !empty($cfg['smtp_password']) &&
        filter_var($cfg['smtp_user']??'',FILTER_VALIDATE_EMAIL) &&
        function_exists('curl_version') && in_array('smtps',curl_version()['protocols'],true),
        'Las transferencias aún no están habilitadas. Contacta al vendedor.',503);
}

function messageFor(array $o): string {
    global $cfg,$mode;
    $number=orderNumber($o['id']);
    $seller=sellerContact();
    $price=fn($cents)=>'$'.number_format($cents/100,2).' MXN';
    $delivery=json_decode($o['delivery'],true);
    $lines=['Laboratorio Diesel Martínez',"Pedido $number",'','Hola, '.$delivery['name'].'.'];
    foreach (json_decode($o['items'],true) as $p)
        $lines[]=$p['qty'].' × '.$p['name'].' — '.$price($p['qty']*$p['price']);
    $lines[]=$delivery['method']==='envio'?'Envío nacional: '.$price($o['shipping']):'Recolección en el laboratorio';
    $lines[]='Total: '.$price($o['total']);
    if ($o['status']==='pendiente') {
        if ($mode==='demo') {
            $lines[]="\nGuarda este número y compártelo con el vendedor para confirmar la disponibilidad y la entrega.";
            $lines[]='Espera la confirmación del vendedor antes de transferir.';
            return implode("\n",$lines);
        }
        $lines[]="\nPedido pendiente de pago.";
        $lines[]='1. Antes de comprar, contacta al vendedor por WhatsApp. Confirma compatibilidad, disponibilidad, total y entrega. Espera su autorización antes de transferir.';
        $lines[]='2. Transfiere el total exacto por SPEI a la siguiente cuenta.';
        $lines[]='Banco: '.$cfg['bank'];
        $lines[]='Beneficiario: '.$cfg['beneficiary'];
        $lines[]='CLABE: '.$cfg['clabe'];
        $lines[]="Concepto: $number";
        $lines[]='3. Envía el comprobante por WhatsApp junto con tu número de pedido. Confirmaremos tu pago cuando veamos el abono en la cuenta.';
    } else {
        $lines[]="Estado: ".$o['status'];
        if (!empty($delivery['tracking'])) $lines[]='Guía: '.$delivery['tracking'];
    }
    $lines[]="\nVendedor: ".$seller['name'];
    $lines[]='Correo: '.($seller['email']?:'[correo de ventas]');
    $lines[]='WhatsApp: '.($seller['phone']?'+'.$seller['phone'].' https://wa.me/'.$seller['phone'].'?text='.rawurlencode("Hola, mi pedido es $number"):'[WhatsApp del vendedor]');
    return implode("\n",$lines);
}

function notifyCustomer(string $id): bool {
    global $cfg,$mode;
    if ($mode!=='live') return false;
    try {
        $o=query('SELECT * FROM dm_orders WHERE id=? AND shop=?',[$id,$mode])->fetch();
        $from=$cfg['smtp_user'];
        $to=$o['email'];
        $text=messageFor($o);
        $subject='Laboratorio Diesel Martínez · '.orderNumber($id).' · '.$o['status'];
        $msg="From: $from\r\nTo: $to\r\nReply-To: ".$cfg['seller_email']."\r\nSubject: =?UTF-8?B?".base64_encode($subject)."?=".
            "\r\nDate: ".date(DATE_RFC2822)."\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($text));
        $stream=fopen('php://temp','w+');
        fwrite($stream,$msg);
        rewind($stream);
        $h=curl_init('smtps://'.$cfg['smtp_host'].':465');
        curl_setopt_array($h,[CURLOPT_USERNAME=>$from,CURLOPT_PASSWORD=>$cfg['smtp_password'],CURLOPT_TIMEOUT=>8,
            CURLOPT_MAIL_FROM=>"<$from>",CURLOPT_MAIL_RCPT=>["<$to>"],CURLOPT_UPLOAD=>true,
            CURLOPT_INFILE=>$stream,CURLOPT_RETURNTRANSFER=>true]);
        if (curl_exec($h)===false) throw new RuntimeException();
        return true;
    } catch (Throwable) {
        error_log('Martinez: fallo SMTP para pedido '.$id);
        return false;
    }
}
