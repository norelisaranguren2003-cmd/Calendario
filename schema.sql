-- Calendario de Adviento Romántico - 24 Días
-- Ejecutar: mysql --default-character-set=utf8mb4 -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS calendario_romantico
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE calendario_romantico;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS calendarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  subtitulo VARCHAR(255),
  fecha_inicio DATE NOT NULL,
  zona_horaria VARCHAR(60) NOT NULL DEFAULT 'America/Caracas',
  modo_prueba BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dias_calendario (
  id INT AUTO_INCREMENT PRIMARY KEY,
  calendario_id INT NOT NULL,
  numero_dia TINYINT NOT NULL,
  titulo_dia VARCHAR(150) NOT NULL,
  poema TEXT,
  foto_url VARCHAR(500),
  pie_de_foto VARCHAR(255),
  detalle_extra VARCHAR(500),
  fecha_desbloqueo DATE NOT NULL,
  abierto BOOLEAN NOT NULL DEFAULT FALSE,
  abierto_en DATETIME NULL,
  UNIQUE KEY uq_calendario_dia (calendario_id, numero_dia),
  CONSTRAINT chk_numero_dia CHECK (numero_dia BETWEEN 1 AND 24),
  CONSTRAINT fk_dias_calendario
    FOREIGN KEY (calendario_id) REFERENCES calendarios(id)
    ON DELETE CASCADE
);

INSERT INTO calendarios (titulo, subtitulo, fecha_inicio, zona_horaria, modo_prueba)
VALUES (
  '24 Noches de Navidad Contigo',
  'Cada noche guarda un regalo, una palabra y un recuerdo solo para ti.',
  '2026-12-01',
  'America/Caracas',
  FALSE
);

SET @cal_id = LAST_INSERT_ID();

INSERT INTO dias_calendario
  (calendario_id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra, fecha_desbloqueo, abierto, abierto_en)
VALUES
(@cal_id, 1,  'La primera noche', NULL, NULL, NULL, NULL, '2026-12-01', FALSE, NULL),
(@cal_id, 2,  'Luz en invierno',  NULL, NULL, NULL, NULL, '2026-12-02', FALSE, NULL),
(@cal_id, 3,  'Tu nombre',        NULL, NULL, NULL, NULL, '2026-12-03', FALSE, NULL),
(@cal_id, 4,  'Calma',            NULL, NULL, NULL, NULL, '2026-12-04', FALSE, NULL),
(@cal_id, 5,  'Brillo',           NULL, NULL, NULL, NULL, '2026-12-05', FALSE, NULL),
(@cal_id, 6,  'Cerca',            NULL, NULL, NULL, NULL, '2026-12-06', FALSE, NULL),
(@cal_id, 7,  'Refugio',          NULL, NULL, NULL, NULL, '2026-12-07', FALSE, NULL),
(@cal_id, 8,  'Promesa',          NULL, NULL, NULL, NULL, '2026-12-08', FALSE, NULL),
(@cal_id, 9,  'Deseo',            NULL, NULL, NULL, NULL, '2026-12-09', FALSE, NULL),
(@cal_id, 10, 'Magia',            NULL, NULL, NULL, NULL, '2026-12-10', FALSE, NULL),
(@cal_id, 11, 'Abrazo',           NULL, NULL, NULL, NULL, '2026-12-11', FALSE, NULL),
(@cal_id, 12, 'Mitad de camino',  NULL, NULL, NULL, NULL, '2026-12-12', FALSE, NULL),
(@cal_id, 13, 'Estrella',         NULL, NULL, NULL, NULL, '2026-12-13', FALSE, NULL),
(@cal_id, 14, 'Susurro',          NULL, NULL, NULL, NULL, '2026-12-14', FALSE, NULL),
(@cal_id, 15, 'Fuego lento',      NULL, NULL, NULL, NULL, '2026-12-15', FALSE, NULL),
(@cal_id, 16, 'Destino',          NULL, NULL, NULL, NULL, '2026-12-16', FALSE, NULL),
(@cal_id, 17, 'Elegirte',         NULL, NULL, NULL, NULL, '2026-12-17', FALSE, NULL),
(@cal_id, 18, 'Noche dorada',     NULL, NULL, NULL, NULL, '2026-12-18', FALSE, NULL),
(@cal_id, 19, 'Gratitud',         NULL, NULL, NULL, NULL, '2026-12-19', FALSE, NULL),
(@cal_id, 20, 'Intención',        NULL, NULL, NULL, NULL, '2026-12-20', FALSE, NULL),
(@cal_id, 21, 'Nieve y vino',     NULL, NULL, NULL, NULL, '2026-12-21', FALSE, NULL),
(@cal_id, 22, 'Cerca de ti',      NULL, NULL, NULL, NULL, '2026-12-22', FALSE, NULL),
(@cal_id, 23, 'Víspera',          NULL, NULL, NULL, NULL, '2026-12-23', FALSE, NULL),
(@cal_id, 24, 'Nochebuena',       NULL, NULL, NULL, NULL, '2026-12-24', FALSE, NULL);
