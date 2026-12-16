#!/bin/sh
set -eu
cd "$(dirname "$0")"
root=$PWD
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/database" "$work/martinez" "$work/public_html"
# Copiar solo rutas de la aplicación, sin archivos privados ni importadores locales.
cp martinez/.htaccess martinez/admin.php martinez/config.example.php martinez/generar-clave.php martinez/mail.php martinez/store.php "$work/martinez/"
git ls-files public | while IFS= read -r path; do
    dest="$work/public_html/${path#public/}"
    mkdir -p "$(dirname "$dest")"
    cp "$path" "$dest"
done
cp README.md "$work/"
php > "$work/database/instalacion.sql" <<'PHP'
<?php
$sql=file_get_contents('database/instalacion.sql');
$products=json_decode(file_get_contents('database/productos.json'),true,512,JSON_THROW_ON_ERROR);
echo explode('INSERT IGNORE INTO dm_products',$sql)[0];
foreach ($products as $i=>[$category,$name,$desc,$price,$stock,$photo]) {
    if (!is_file('public/'.$photo)) throw new Exception("Falta $photo");
    $values=array_map(fn($v)=>"'".str_replace("'","''",(string)$v)."'",[$i+1,'demo',$name,$desc,$photo,$price,$stock,1]);
    echo 'INSERT IGNORE INTO dm_products(id,shop,name,description,image,price,stock,active) VALUES ('.implode(',',$values).");\n";
}
PHP
cd "$work"
zip -qr cpanel.zip public_html martinez database README.md
unzip -tq cpanel.zip
mv cpanel.zip "$root/cpanel.zip"
echo "Paquete creado en $root/cpanel.zip"
