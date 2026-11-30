-- Calendario de Adviento Romántico - 24 Días
-- Solo estructura (DDL). Los datos de ejemplo están en seed.sql.
-- Opción recomendada: npm run db:init (crea la base, tablas y datos una sola vez).
-- Manual: mysql --default-character-set=utf8mb4 -u root -p < schema.sql
--         mysql --default-character-set=utf8mb4 -u root -p < seed.sql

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
  desbloqueado BOOLEAN NOT NULL DEFAULT FALSE,
  abierto BOOLEAN NOT NULL DEFAULT FALSE,
  abierto_en DATETIME NULL,
  UNIQUE KEY uq_calendario_dia (calendario_id, numero_dia),
  CONSTRAINT fk_dias_calendario
    FOREIGN KEY (calendario_id) REFERENCES calendarios(id)
    ON DELETE CASCADE
);
