<?php
if (PHP_SAPI !== 'cli') exit('Usa la terminal de VS Code.');
echo "Iniciando revisión del catálogo local...\n";
if (in_array('--verificar',$argv,true)) echo "Solo lectura.\n";
try {
    $file=dirname(__DIR__).'/martinez/config.php';
    if (!is_file($file)) throw new Exception('Ejecuta desde la raíz de laboratoriodieselgonzale.');
    $cfg=require $file;
    if (($cfg['mode']??'')!=='demo' || !preg_match('/^mysql:.*(?:host=|unix_socket=)(?:localhost|127\.0\.0\.1|\/Applications\/MAMP|\/tmp)[;\/]/',$cfg['dsn'])) {
        throw new Exception('Solo se permite la conexión local en modo demo.');
    }
    $db=new PDO($cfg['dsn'],$cfg['user'],$cfg['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false]);
    if ($db->query('SELECT DATABASE()')->fetchColumn()!=='lab_diesel_mtz') throw new Exception('Selecciona lab_diesel_mtz en config.php.');
    echo "Conectado a lab_diesel_mtz.\n";
    $n=$db->query("SELECT COUNT(*) FROM dm_products WHERE shop='demo' AND active=1")->fetchColumn();
    $content=$db->query("SELECT COUNT(*) FROM dm_content WHERE shop='demo'")->fetchColumn();
    echo "Productos activos: $n. Configuración demo: $content.\n";
    if (in_array('--verificar',$argv,true)) exit;
    $products=json_decode(file_get_contents(__DIR__.'/productos.json'),true,512,JSON_THROW_ON_ERROR);
    if(count($products)!==15) throw new Exception('Catálogo incompleto.');
    function runQuery($sql,$args=[]){
        global $db;
        $q=$db->prepare($sql);
        $q->execute($args);
        return $q;
    }
    $db->beginTransaction();
    runQuery("INSERT IGNORE INTO dm_content(shop,hero,shipping) VALUES ('demo','',18000),('live','',NULL)");
    runQuery("INSERT IGNORE INTO dm_users(username,password_hash,`role`,active) VALUES ('admin',?,'super_admin',1)",[password_hash('12345678',PASSWORD_DEFAULT)]);
    $added=0;
    foreach($products as [$category,$name,$desc,$price,$stock,$image]){
        if (!is_file(dirname(__DIR__).'/public/'.$image)) throw new Exception("Falta la foto $image");
        runQuery('INSERT IGNORE INTO dm_categories(name) VALUES (?)',[$category]);
        $cid=runQuery('SELECT id FROM dm_categories WHERE name=?',[$category])->fetchColumn();
        $p=runQuery("SELECT id,image FROM dm_products WHERE shop='demo' AND name=? LIMIT 1",[$name])->fetch(PDO::FETCH_ASSOC);
        if(!$p){
            runQuery("INSERT INTO dm_products(shop,category_id,name,description,price,stock,active,image) VALUES ('demo',?,?,?,?,?,1,?)",[$cid,$name,$desc,$price,$stock,$image]);
            $added++;
        }elseif(!$p['image'] || str_starts_with($p['image'],'data:image/jpeg;base64,')){
            runQuery('UPDATE dm_products SET image=?,category_id=COALESCE(category_id,?) WHERE id=?',[$image,$cid,$p['id']]);
        }
    }
    $n=runQuery("SELECT COUNT(*) FROM dm_products WHERE shop='demo' AND active=1")->fetchColumn();
    $photos=runQuery("SELECT COUNT(*) FROM dm_products WHERE shop='demo' AND active=1 AND LENGTH(image)>0")->fetchColumn();
    if ($n<15 || $photos<15) throw new Exception('Hay menos de 15 productos activos con imagen. Revisa el inventario.');
    $db->commit();
    echo "Fotos registradas: $photos.\n";
    echo "Importación completa. Nuevos: $added. Productos activos: $n.\n";
} catch(Throwable $e){
    if(isset($db)&&$db->inTransaction())$db->rollBack();
    fwrite(STDERR,"Error: ".$e->getMessage()."\n");
    exit(1);
}
