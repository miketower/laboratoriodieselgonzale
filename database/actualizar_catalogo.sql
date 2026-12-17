-- Importar en la base ya instalada. Solo afecta al catálogo demo.
SET NAMES utf8mb4;
START TRANSACTION;
CREATE TEMPORARY TABLE dm_catalogo_importacion (
 name VARCHAR(100), anterior VARCHAR(100), description TEXT,
 image VARCHAR(100), price INT, stock INT
) DEFAULT CHARSET=utf8mb4;

INSERT INTO dm_catalogo_importacion VALUES
('Inyector Common Rail', 'Inyector Common Rail', 'Inyectores y toberas · Inyector electrónico de alta presión con conector de dos vías.', 'demo/01.jpg', 325000, 8),
('Inyector unitario', 'Inyector unitario', 'Inyectores y toberas · Conjunto con resorte y actuador eléctrico para motor diésel de trabajo pesado.', 'demo/02.jpg', 468000, 5),
('Tobera de inyector', 'Tobera de inyector', 'Inyectores y toberas · Punta de pulverización con aguja de precisión. Verifica el código de la pieza.', 'demo/03.jpg', 79000, 16),
('Bomba de alta presión', 'Bomba de alta presión', 'Bombas de combustible · Bomba para sistema Common Rail con válvula dosificadora.', 'demo/04.jpg', 1245000, 3),
('Bomba eléctrica de alimentación', 'Bomba eléctrica de alimentación', 'Bombas de combustible · Bomba cilíndrica de baja presión para suministro de diésel.', 'demo/05.jpg', 135000, 9),
('Bomba manual de cebado', 'Bomba manual de cebado', 'Bombas de combustible · Cebador de émbolo para purgar aire del circuito de combustible.', 'demo/06.jpg', 58500, 12),
('Cartucho filtrante diésel', 'Cartucho filtrante diésel', 'Filtración · Elemento de papel plegado para portafiltro reutilizable.', 'demo/07.jpg', 29000, 30),
('Filtro de combustible roscado', 'Filtro de combustible', 'Filtración · Filtro metálico de reemplazo con junta de sellado.', 'demo/08.jpg', 42000, 24),
('Separador de agua y diésel', 'Separador de agua y diésel', 'Filtración · Conjunto con vaso transparente y drenaje inferior.', 'demo/09.jpg', 119000, 7),
('Turbocargador completo', 'Turbocargador completo', 'Turbocargadores · Conjunto de turbina y compresor. Confirma la orientación de las conexiones.', 'demo/10.jpg', 1590000, 2),
('Cartucho central CHRA', 'Cartucho central CHRA', 'Turbocargadores · Núcleo de turbocargador con eje y ruedas de turbina y compresor.', 'demo/11.jpg', 525000, 6),
('Actuador neumático de turbo', 'Actuador neumático de turbo', 'Turbocargadores · Actuador de diafragma con varilla de control.', 'demo/12.jpg', 178000, 8),
('Kit de sellos de retorno', 'Kit de sellos', 'Sellos y sensores · Cinco juntas tóricas de distintas medidas para el retorno de combustible.', 'demo/13.jpg', 23500, 40),
('Arandelas de cobre para inyector', 'Arandelas de cobre para inyector', 'Sellos y sensores · Juego de cinco arandelas de sellado en medidas surtidas.', 'demo/14.jpg', 16500, 35),
('Sensor de presión de riel', 'Sensor de presión de riel', 'Sellos y sensores · Transductor roscado con conector eléctrico para riel de combustible.', 'demo/15.jpg', 159500, 11);

UPDATE dm_products p
JOIN dm_catalogo_importacion c ON p.name IN (c.name, c.anterior)
SET p.image = c.image
WHERE p.shop = 'demo' AND COALESCE(TRIM(p.image), '') = '';

INSERT INTO dm_products (shop, name, description, image, price, stock, active)
SELECT 'demo', c.name, c.description, c.image, c.price, c.stock, 1
FROM dm_catalogo_importacion c
LEFT JOIN dm_products p ON p.shop = 'demo' AND p.name IN (c.name, c.anterior)
WHERE p.id IS NULL;

DROP TEMPORARY TABLE dm_catalogo_importacion;
COMMIT;

SELECT COUNT(*) AS productos, SUM(image <> '') AS con_imagen
FROM dm_products WHERE shop = 'demo';
