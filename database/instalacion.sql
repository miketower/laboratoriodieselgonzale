-- Selecciona la base de datos del sitio en phpMyAdmin antes de importar.
CREATE TABLE IF NOT EXISTS dm_products (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 shop VARCHAR(10) NOT NULL,
 name VARCHAR(100) NOT NULL,
 description TEXT NOT NULL,
 image TEXT NOT NULL,
 price INT UNSIGNED NOT NULL,
 stock INT UNSIGNED NOT NULL,
 active TINYINT NOT NULL,
 INDEX (shop,active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS dm_content (
 shop VARCHAR(10) PRIMARY KEY,
 hero TEXT NOT NULL,
 shipping INT UNSIGNED NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS dm_orders (
 id CHAR(32) PRIMARY KEY,
 shop VARCHAR(10) NOT NULL,
 created DATETIME NOT NULL,
 email VARCHAR(254) NOT NULL,
 items TEXT NOT NULL,
 total INT UNSIGNED NOT NULL,
 status VARCHAR(20) NOT NULL,
 preference VARCHAR(150) NULL,
 delivery TEXT NOT NULL,
 shipping INT UNSIGNED NOT NULL,
 payment VARCHAR(64) UNIQUE,
 INDEX (shop,created)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO dm_content (shop,hero,shipping) VALUES ('demo','',18000),('sandbox','',NULL),('live','',NULL);
INSERT IGNORE INTO dm_products (id,shop,name,description,image,price,stock,active) VALUES
(1,'demo','Inyector Common Rail','Verifica el código de tu inyector antes de comprar.','',325000,4,1),
(2,'demo','Kit de sellos','Juego de sellos para mantenimiento.','',45000,12,1),
(3,'demo','Filtro de combustible','Confirma la compatibilidad con tu motor.','',68000,8,1);
