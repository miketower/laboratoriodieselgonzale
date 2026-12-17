# Laboratorio Diesel Martínez

Tienda PHP 8.2 y MySQL para https://laboratoriodieselmartinez.com. El código de la carpeta public corresponde a public_html en el ZIP. La instalación parte de un catálogo de demostración. No importa automáticamente datos de la versión anterior en SQLite.

## Generar el ZIP desde la terminal de VS Code

En macOS, ejecuta `sh preparar-cpanel.sh` desde el repositorio actualizado. Necesitas Git, PHP, zip y unzip. El comando crea o reemplaza cpanel.zip en la raíz con public_html, martinez, database y esta guía. No incluye config.php, cuentas locales ni pedidos. El SQL del ZIP incluye los 15 productos con fotos para una base nueva. Evita reimportar sobre una instalación con datos propios.

## Instalación en cPanel

1. Respalda archivos y bases del sitio actual. En Dominios confirma la raíz de laboratoriodieselmartinez.com. Verifica AutoSSL, HTTPS y la redirección de HTTP a HTTPS. Selecciona PHP 8.2 o superior para este dominio y activa PDO, pdo_mysql, session y curl. Se probó con PHP 8.2.32 y MariaDB 10.11. Para producción usa una versión mantenida por tu proveedor.
2. En el asistente de bases de datos MySQL crea una base vacía y un usuario exclusivo. Asígnale permisos sobre la base. Para uso normal bastan SELECT, INSERT y UPDATE. La importación inicial también requiere CREATE. Guarda los nombres completos con el prefijo de la cuenta y la contraseña fuera de Git.
3. Abre phpMyAdmin, selecciona la base e importa database/instalacion.sql en UTF-8. Se crearán dm_products, dm_content y dm_orders con el motor InnoDB. No ejecutes las pruebas automatizadas contra esta base.
4. Extrae el ZIP en una carpeta temporal privada de tu cuenta, fuera de public_html. Activa Mostrar archivos ocultos. Copia martinez junto a public_html, por ejemplo /home/USUARIO/martinez. Copia el contenido de public_html a la raíz del dominio. Conserva las reglas de PHP y SSL que cPanel haya puesto en .htaccess e integra las reglas del paquete. Si el proveedor prohíbe Options, omite la línea Options -Indexes y desactiva los índices desde cPanel. Si la raíz del dominio es otra, ajusta $private en api.php a la ruta absoluta privada. Mantén SQL, README y configuración fuera del directorio público.
5. Antes de crear config.php, genera una contraseña aleatoria para el panel. En la terminal de cPanel ejecuta `php ~/martinez/generar-clave.php`. Sin terminal puedes copiar temporalmente generar-clave.php a la raíz web, abrir https://laboratoriodieselmartinez.com/generar-clave.php una vez y retirar esa copia al terminar. Guarda la contraseña en un gestor y conserva el hash de la misma ejecución. El generador no registra cuentas ni guarda datos.
6. Copia martinez/config.example.php a martinez/config.php en la carpeta privada. Edita dsn, user y password para MySQL. Sustituye CUENTA_tienda en dsn por el nombre completo de la base. Confirma el servidor MySQL con tu proveedor. En admins coloca el hash entre comillas simples junto a admin. Para añadir otro administrador usa otro nombre y otro hash. Todos los administradores tienen los mismos permisos. Usa permisos 600 para config.php si PHP corre como dueño de la cuenta. Nunca compartas el archivo. Mantén mode en demo para las primeras pruebas.
7. Abre /tienda.html y /admin.html con HTTPS. Entra con admin y la contraseña generada. Prueba el buscador y realiza pedidos ficticios con recolección y con envío. Verifica cantidades, registro de guía y entrega. Comprueba que /martinez/config.php no sea accesible. El panel cierra sesiones tras 30 minutos de inactividad. Protege los accesos y el checkout con límites de solicitudes del alojamiento.
8. El modo demo del ZIP muestra 15 artículos y envío nacional de ejemplo de $180 MXN. Cada modo tiene inventario, pedidos y contenido separados. En el panel define la descripción de portada, productos, imágenes HTTPS, precios finales y existencias. Una tarifa nacional vacía desactiva el envío, cero ofrece envío gratuito. La recolección permanece disponible. La guía de paquetería se registra manualmente.

## Pedidos por transferencia bancaria

En demo utiliza datos ficticios. El sitio presenta el catálogo sin etiquetas de demostración. Protege la carpeta del dominio con Privacidad del directorio de cPanel antes de publicar los archivos. Los pedidos se guardan y reservan inventario. Se muestra un resumen sin enviar correo ni revelar datos bancarios. Mantén el acceso restringido hasta confirmar tarifas, existencias y datos comerciales.

Para actualizar una instalación existente conserva la base de datos y el archivo privado martinez/config.php. No necesitas volver a importar el SQL. Añade los campos nuevos siguiendo config.example.php. Usa demo para probar y live solo en producción. Retira los archivos antiguos mercado.php y payments.php del servidor. Revisa el texto de portada personalizado si incluye el nombre anterior.

- Configura seller_name, seller_email y whatsapp (formato internacional sin signos, 52 seguido de diez dígitos en México). Estos datos de contacto son públicos.
- Configura bank, beneficiary y clabe (18 dígitos como cadena) únicamente en el archivo privado. Comprueba con el banco que los datos son correctos. Nunca guardes claves de banca electrónica. Las instrucciones de depósito se comparten con el comprador por correo.
- Configura smtp_host, smtp_user (correo completo) y smtp_password. Usa el servidor SSL/TLS del proveedor en puerto 465 con cURL y SMTPS. Verifica SPF y DKIM. Haz una prueba de recepción controlada en el hospedaje antes de anunciar la tienda.
- El cliente confirma que contactó al vendedor antes del pedido. Se reservan existencias y se genera un número DM- que identifica el pedido y sirve de concepto de transferencia. Si falla el correo inicial, el pedido se conserva. Puedes reenviar instrucciones desde el panel.
- En live, cada pedido nuevo genera dos mensajes independientes en HTML y texto plano. El comprador recibe instrucciones y seller_email recibe el aviso de ventas. En Pedidos puedes reenviar el estado actual a cada destinatario sin cambiar existencias. Revisa el registro de errores PHP si falla SMTP. Configura url con el dominio HTTPS para mostrar el logotipo.
- El cliente adjunta manualmente su comprobante al chat de WhatsApp. Antes de confirmar en el panel verifica el abono en la cuenta bancaria. Solo después procede la entrega o el registro de envío. Los pedidos pendientes no vencen automáticamente. Cancela los abandonados tras comprobar que no se recibió la transferencia. Esto devuelve el inventario una sola vez.
- Revisa contacto, tarifas, productos, políticas de entrega y devolución, aviso de privacidad y respaldos. Limita las solicitudes de checkout y login en el alojamiento para proteger las reservas y los envíos de correo.

## Desarrollo en VS Code

Usa PHP con pdo_mysql y MySQL local. Importa el SQL, genera el hash y crea martinez/config.php con tu base local y url http://127.0.0.1:3000. Desde la raíz ejecuta `php -S 127.0.0.1:3000 -t public`. El servidor de PHP sustituye al anterior npm start. La versión Node.js y SQLite permanece en el historial de Git en b89b1c2.

Para pruebas automatizadas importa el SQL en una base nueva de prueba terminada en _test. Define TEST_DSN, TEST_USER y TEST_PASSWORD en el entorno local y ejecuta `php tests/tienda.php`. Las pruebas modifican la base y verifican la plantilla sin enviar correos. Usa una base nueva en cada ejecución.
