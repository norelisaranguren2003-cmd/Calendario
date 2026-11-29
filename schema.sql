-- Crea la base de datos y tablas para el Calendario Romántico
-- Ejecuta: mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS calendario_romantico
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE calendario_romantico;

CREATE TABLE IF NOT EXISTS calendarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(120) NOT NULL,
  subtitulo VARCHAR(255),
  fecha_inicio DATE NOT NULL,
  zona_horaria VARCHAR(60) DEFAULT 'America/Caracas',
  modo_prueba BOOLEAN DEFAULT FALSE,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dias_calendario (
  id INT AUTO_INCREMENT PRIMARY KEY,
  calendario_id INT NOT NULL,
  numero_dia TINYINT NOT NULL CHECK (numero_dia BETWEEN 1 AND 24),
  titulo_dia VARCHAR(120) NOT NULL,
  poema TEXT,
  foto_url VARCHAR(255),
  pie_de_foto VARCHAR(200),
  detalle_extra VARCHAR(255),
  fecha_desbloqueo DATE NOT NULL,
  abierto BOOLEAN DEFAULT FALSE,
  abierto_en DATETIME NULL,
  UNIQUE KEY uq_calendario_dia (calendario_id, numero_dia),
  CONSTRAINT fk_dias_calendario
    FOREIGN KEY (calendario_id) REFERENCES calendarios(id)
    ON DELETE CASCADE
);
