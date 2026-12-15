<?php
declare(strict_types=1);

function mercado(string $path,?array $body=null): array {
    global $cfg;
    ensure(!empty($cfg['mp_token']) && !empty($cfg['mp_secret']),'Faltan credenciales',503);
    $h=curl_init('https://api.mercadopago.com/'.$path);
    curl_setopt_array($h,[
        CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$cfg['mp_token'],'Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>12,CURLOPT_CONNECTTIMEOUT=>5
    ]);
    if ($body!==null) curl_setopt($h,CURLOPT_POSTFIELDS,json_encode($body,JSON_THROW_ON_ERROR));
    $response=curl_exec($h);
    ensure($response!==false && intdiv(curl_getinfo($h,CURLINFO_RESPONSE_CODE),100)===2,'Error de Mercado Pago',502);
    return json_decode($response,true,32,JSON_THROW_ON_ERROR);
}
