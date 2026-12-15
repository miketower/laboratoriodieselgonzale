# Laboratorio de Diesel Martínez

Sitio, tienda y panel en español para México. Usa Node.js 24 con SQLite integrado. Desde la raíz del repositorio ejecuta `npm start`. No requiere instalar dependencias. Live Server y GitHub Pages solo sirven archivos estáticos y no ejecutan la tienda.

## Prueba local

- Abre http://localhost:3000/ para la portada, http://localhost:3000/tienda.html para comprar y http://localhost:3000/admin.html para administrar.
- El primer arranque local crea una clave aleatoria en `data/admin.key`. Ábrela localmente y pégala en el panel. No compartas esa clave ni la subas a Git. La sesión del panel se pierde al recargar.
- El modo demo trae tres ejemplos y envío de $180 MXN. Usa datos ficticios. Simular un pedido descuenta existencias de prueba y guarda el pedido sin cobrar.
- Edita la descripción de la portada, la tarifa nacional y el catálogo desde el panel. Los precios son finales en MXN. Una tarifa vacía desactiva el envío y cero ofrece envío gratuito. La recolección siempre está disponible sin cargo. Las imágenes se indican mediante enlaces HTTPS públicos de confianza. Oculta un producto desmarcando su visibilidad.
- En pedidos puedes registrar la paquetería y guía manualmente y confirmar entregas. El panel no compra guías ni manda mensajes automáticos al comprador.
- Ejecuta `npm test` para verificar las transacciones e integración con respuestas simuladas de Mercado Pago.

## Mercado Pago Checkout Pro

Despliega un proceso de Node.js con disco persistente, HTTPS y acceso saliente a api.mercadopago.com. Publica la raíz del servicio sin prefijo de ruta. Configura estas variables en el servidor. Las claves solo van en el gestor de secretos del alojamiento.

| Variable | Uso |
| --- | --- |
| MP_MODE | demo por defecto, sandbox para pruebas y live para cobros |
| MP_ACCESS_TOKEN | Access Token de la cuenta vendedora para el modo elegido |
| MP_WEBHOOK_SECRET | Firma secreta de Webhooks de la aplicación |
| ADMIN_TOKEN | Clave aleatoria privada de al menos 32 caracteres |
| PUBLIC_URL | Origen HTTPS público sin barra final |
| DATA_DIR | Directorio persistente privado, por defecto data |
| HOST y PORT | Por defecto 127.0.0.1 y 3000. Configura HOST según el alojamiento |
| NODE_ENV | production exige MP_MODE=live. Usa un entorno de pruebas independiente para sandbox |

En Mercado Pago configura notificaciones de pagos en `https://TU-DOMINIO/api/webhook`. Valida con una cuenta de prueba en sandbox que el retorno, la firma y la consulta del pago funcionan. Las bases demo, sandbox y live son independientes. Carga productos, existencias y tarifa para cada entorno. La tienda no captura datos de tarjeta. Solo una confirmación firmada con un pago aprobado del importe esperado en MXN cambia el pedido a pagado.

Cada pedido reserva stock. La preferencia dura una hora. Si se abandona el pago, verifica la referencia completa en Mercado Pago antes de liberar la reserva vencida desde el panel. Espera si existe un pago en proceso. Revisa manualmente reembolsos, contracargos y pagos tardíos. El estado revisar requiere conciliación. El panel no inicia devoluciones.

Antes de vender confirma datos del laboratorio, servicios, productos, precios, inventario, tarifas, dirección de recolección y canal de contacto. Publica condiciones de venta, política de devoluciones y aviso de privacidad. Configura límites de peticiones en el proxy, copias de seguridad y acceso restringido al directorio de datos, que contiene datos personales. No sirvas la raíz del repositorio como directorio público.
