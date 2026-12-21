<?php
declare(strict_types=1);

function orderNumber(string $id): string {
    return 'DM-'.strtoupper(substr($id,0,12));
}

function sellerContact(): array {
    global $cfg;
    $phone=trim($cfg['whatsapp']??'') ?: '528117648835';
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

const PICKUP_MAP='https://www.google.com/maps/search/?api=1&query=25.76677,-100.38329';

function messageFor(array $o, bool $sales=false): string {
    global $cfg,$mode;
    $number=orderNumber($o['id']);
    $seller=sellerContact();
    $price=fn($cents)=>'$'.number_format($cents/100,2).' MXN';
    $delivery=json_decode($o['delivery'],true);
    $lines=['Laboratorio Diesel Martínez',"Pedido $number",'','Hola, '.$delivery['name'].'.'];
    if ($sales) {
        $lines=['Laboratorio Diesel Martínez',"Pedido $number","Estado: ".$o['status'],'',
            'Cliente: '.$delivery['name'],'Correo: '.$o['email'],'Teléfono: '.$delivery['phone']];
        if ($delivery['method']==='envio') {
            $lines[]='Dirección: '.implode(', ',array_map(fn($key)=>$delivery[$key],['street','district','city','state','zip']));
        }
        $lines[]='';
    }
    foreach (json_decode($o['items'],true) as $p)
        $lines[]=$p['qty'].' × '.$p['name'].' — '.$price($p['qty']*$p['price']);
    $lines[]=$delivery['method']==='envio'?'Envío nacional: '.$price($o['shipping']):'Recolección en el laboratorio';
    if ($delivery['method']==='recoger') {
        $lines[]='Heliotropo #9620, Fomerrey 116, San Bernabé, Monterrey, Nuevo León, México, C.P. 64106';
        $lines[]=PICKUP_MAP;
    }
    $lines[]='Total: '.$price($o['total']);
    if ($sales) {
        if ($o['status']==='pendiente') $lines[]="Confirma la disponibilidad y la entrega con el cliente. Verifica el abono antes de marcar el pedido como pagado.";
        return implode("\n",$lines);
    }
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

function orderHtml(array $o, bool $sales): string {
    global $cfg;
    $escape=fn($value)=>htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $number=orderNumber($o['id']);
    $title=$sales?'Pedido de cliente':($o['status']==='pendiente'?'Recibimos tu pedido':'Actualización de tu pedido');
    $base=rtrim($cfg['url']??'','/');
    if (!str_starts_with($base,'https://')) $base='https://laboratoriodieselmartinez.com';
    $logo=$escape($base.'/martinez.jpeg');
    $html=<<<HTML
<!doctype html><html lang="es"><body style="margin:0;background:#f4f4f4;font-family:Arial,sans-serif;color:#191919">
<div style="max-width:580px;margin:20px auto;background:white">
<div style="padding:14px;text-align:center"><img src="$logo" alt="Laboratorio Diesel Martínez" width="112"></div>
<div style="background:#171717;color:white;padding:22px;border-bottom:6px solid #ffc400">
<strong style="color:#ffc400">$number</strong><h1 style="margin:6px 0;font-size:24px">$title</h1></div>
<div style="padding:22px;line-height:1.55;overflow-wrap:anywhere">
HTML;
    foreach (array_slice(explode("\n",messageFor($o,$sales)),3) as $line) {
        if ($line===PICKUP_MAP) {
            $html.='<a style="color:#086b42;font-weight:bold" href="'.$escape(PICKUP_MAP).'">Ver en Google Maps</a>';
            continue;
        }
        if (str_starts_with($line,'WhatsApp: +')) {
            $html.='<p>WhatsApp · +'.sellerContact()['phone'].'</p>';
            continue;
        }
        $style='margin:7px 0';
        if (str_starts_with($line,'Total: ')) $style.=';background:#fff3c4;padding:12px;font-weight:bold;font-size:19px';
        $html.='<p style="'.$style.'">'.$escape($line).'</p>';
    }
    if (!$sales) {
        $phone=sellerContact()['phone'];
        $url="https://wa.me/$phone?text=".rawurlencode("Hola, quisiera consultar mi pedido $number.");
        $button='Consultar por WhatsApp';
        if ($o['status']==='pendiente') {
            $url="https://wa.me/$phone?text=".rawurlencode("Hola, envío el comprobante del pedido $number.");
            $button='Enviar comprobante por WhatsApp';
        }
        $html.='<a style="display:inline-block;background:#087447;color:white;padding:14px;border-radius:6px;text-decoration:none;font-weight:bold" href="'.$escape($url).'">'.$button.'</a>';
    }
    return $html.'</div></div></body></html>';
}

function orderEmail(array $o, bool $sales, bool $new=false): string {
    global $cfg;
    $from=$cfg['smtp_user'];
    $to=$sales?$cfg['seller_email']:$o['email'];
    $reply=$sales?$o['email']:$cfg['seller_email'];
    foreach ([$from,$to,$reply] as $address) {
        if (!filter_var($address,FILTER_VALIDATE_EMAIL)) throw new RuntimeException('Correo inválido');
    }
    $subject=($sales&&$new?'Nuevo pedido':'Pedido').' '.orderNumber($o['id']).' · '.$o['status'];
    $boundary='dm_'.bin2hex(random_bytes(16));
    $msg="From: $from\r\nTo: $to\r\nReply-To: $reply\r\nSubject: =?UTF-8?B?".base64_encode($subject)."?=\r\n".
        "Date: ".date(DATE_RFC2822)."\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=\"$boundary\"\r\n\r\n";
    foreach (['plain'=>messageFor($o,$sales),'html'=>orderHtml($o,$sales)] as $type=>$body) {
        $msg.="--$boundary\r\nContent-Type: text/$type; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($body));
    }
    return $msg."--$boundary--\r\n";
}

function orderRecipients(array $order, bool $sales): array {
    global $cfg;
    if (!$sales) return [$order['email']];
    $owner='soporteyventa@outlook.com';
    $primary=$cfg['seller_email'];
    return strcasecmp($primary,$owner)===0 ? [$primary] : [$primary,$owner];
}

function notifyOrder(string $id, bool $sales=false, bool $new=false): bool {
    global $cfg,$mode;
    if ($mode!=='live') return false;
    try {
        $o=query('SELECT * FROM dm_orders WHERE id=? AND shop=?',[$id,$mode])->fetch();
        if (!$o) return false;
        $msg=orderEmail($o,$sales,$new);
        $ok=true;
        foreach (orderRecipients($o,$sales) as $index=>$to) {
            if (!sendOrderCopy($to,$msg)) {
                error_log('Martinez: fallo SMTP '.($sales?'ventas '.$index:'cliente').' para pedido '.$id);
                $ok=false;
            }
        }
        return $ok;
    } catch (Throwable) {
        error_log('Martinez: error al preparar correo para pedido '.$id);
        return false;
    }
}

// Cada entrega SMTP es independiente. La copia privada no modifica la cabecera To.
function sendOrderCopy(string $to, string $msg): bool {
    global $cfg;
    try {
        $from=$cfg['smtp_user'];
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
        return false;
    }
}
