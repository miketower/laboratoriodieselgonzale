# Laboratorio de Diesel Martínez

Tienda PHP 8.2 y MySQL para https://laboratoriodieselmartinez.com. El código de la carpeta public corresponde a public_html en el ZIP. La instalación parte de un catálogo de demostración. No importa automáticamente datos de la versión anterior en SQLite.

## Instalación en cPanel

1. Respalda archivos y bases del sitio actual. En Dominios confirma la raíz de laboratoriodieselmartinez.com. Verifica AutoSSL, HTTPS y la redirección de HTTP a HTTPS. Selecciona PHP 8.2 o superior para este dominio y activa PDO, pdo_mysql, session y curl. Se probó con PHP 8.2.32 y MariaDB 10.11. Para producción usa una versión mantenida por tu proveedor.
2. En el asistente de bases de datos MySQL crea una base vacía y un usuario exclusivo. Asígnale permisos sobre la base. Para uso normal bastan SELECT, INSERT y UPDATE. La importación inicial también requiere CREATE. Guarda los nombres completos con el prefijo de la cuenta y la contraseña fuera de Git.
3. Abre phpMyAdmin, selecciona la base e importa database/instalacion.sql en UTF-8. Se crearán dm_products, dm_content y dm_orders con el motor InnoDB. No ejecutes las pruebas automatizadas contra esta base.
4. Extrae el ZIP en una carpeta temporal privada de tu cuenta, fuera de public_html. Activa Mostrar archivos ocultos. Copia martinez junto a public_html, por ejemplo /home/USUARIO/martinez. Copia el contenido de public_html a la raíz del dominio. Conserva las reglas de PHP y SSL que cPanel haya puesto en .htaccess e integra las reglas del paquete. Si el proveedor prohíbe Options, omite la línea Options -Indexes y desactiva los índices desde cPanel. Si la raíz del dominio es otra, ajusta $private en api.php a la ruta absoluta privada. Mantén SQL, README y configuración fuera del directorio público.
5. Antes de crear config.php, genera una contraseña aleatoria para el panel. En la terminal de cPanel ejecuta `php ~/martinez/generar-clave.php`. Sin terminal puedes copiar temporalmente generar-clave.php a la raíz web, abrir https://laboratoriodieselmartinez.com/generar-clave.php una vez y retirar esa copia al terminar. Guarda la contraseña en un gestor y conserva el hash de la misma ejecución. El generador no registra cuentas ni guarda datos.
6. Copia martinez/config.example.php a martinez/config.php en la carpeta privada. Edita dsn, user y password para MySQL. Sustituye CUENTA_tienda en dsn por el nombre completo de la base. Confirma el servidor MySQL con tu proveedor. En admins coloca el hash entre comillas simples junto a admin. Para añadir otro administrador usa otro nombre y otro hash. Todos los administradores tienen los mismos permisos. Usa permisos 600 para config.php si PHP corre como dueño de la cuenta. Nunca compartas el archivo. Mantén mode en demo para las primeras pruebas.
7. Abre /tienda.html y /admin.html con HTTPS. Entra con admin y la contraseña generada. Prueba el buscador y realiza pedidos ficticios con recolección y con envío. Verifica cantidades, registro de guía y entrega. Comprueba que /martinez/config.php no sea accesible. El panel cierra sesiones tras 30 minutos de inactividad. Protege los accesos y el checkout con límites de solicitudes del alojamiento.
8. El modo demo muestra tres artículos y envío nacional de ejemplo de $180 MXN. Cada modo tiene inventario, pedidos y contenido separados. En el panel define la descripción de portada, productos, imágenes HTTPS, precios finales y existencias. Una tarifa nacional vacía desactiva el envío, cero ofrece envío gratuito. La recolección permanece disponible. La guía de paquetería se registra manualmente.

## Mercado Pago Checkout Pro

Configura en privado mp_token y mp_secret con el Access Token y la firma secreta de Webhooks de la aplicación. Cambia mode a sandbox, registra productos de prueba y configura el evento de pagos en la URL siguiente.

`https://laboratoriodieselmartinez.com/api.php?route=webhook`

El hospedaje necesita conexiones HTTPS salientes a api.mercadopago.com y debe permitir las notificaciones con los encabezados x-request-id y x-signature. Prueba con cuentas de prueba del proveedor. Comprueba la llegada de la notificación, el importe y el estado pagado en el panel. El regreso del navegador por sí solo no confirma el pago. La preferencia vence en una hora. Para reservas abandonadas espera 65 minutos y comprueba en Mercado Pago que no existe un pago aprobado o en proceso antes de liberarlas. Concilia manualmente contracargos, devoluciones, pagos tardíos y pedidos en estado revisar.

## Correo y salida a producción

Opcionalmente configura smtp_host, smtp_user (correo completo) y smtp_password de la cuenta de correo. Usa el nombre del servidor que indique cPanel para SSL/TLS en puerto 465. PHP cURL debe admitir SMTPS. En live se intenta enviar una confirmación al cliente tras pago, envío y entrega. Un fallo queda en el registro de PHP sin reintentos automáticos. Verifica el correo, SPF y DKIM con tu proveedor.

Antes de activar live configura credenciales de producción, firma de producción, productos y tarifas reales. Restringe el acceso público durante la puesta a punto. Confirma contacto, WhatsApp, servicios, dirección de recolección, políticas de entrega y devolución, aviso de privacidad y respaldos. El WhatsApp actual permite elegir destinatario. Verifica una compra controlada, la conciliación y el correo antes de abrir ventas.

## Desarrollo en VS Code

Usa PHP con pdo_mysql y MySQL local. Importa el SQL, genera el hash y crea martinez/config.php con tu base local y url http://127.0.0.1:3000. Desde la raíz ejecuta `php -S 127.0.0.1:3000 -t public`. El servidor de PHP sustituye al anterior npm start. La versión Node.js y SQLite permanece en el historial de Git en b89b1c2.

Para pruebas automatizadas importa el SQL en una base nueva de prueba terminada en _test. Define TEST_DSN, TEST_USER y TEST_PASSWORD en el entorno local y ejecuta `php tests/tienda.php`. Las pruebas modifican la base y simulan Mercado Pago. Usa una base nueva en cada ejecución.
