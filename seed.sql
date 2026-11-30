-- Datos de ejemplo. Ajusta calendario_id, fechas y contenido a tu gusto.
-- Ejecuta UNA sola vez después de schema.sql, o usa `npm run db:init` (recomendado).
-- Manual: mysql --default-character-set=utf8mb4 -u root -p calendario_romantico < seed.sql

USE calendario_romantico;
SET NAMES utf8mb4;

INSERT INTO calendarios (titulo, subtitulo, fecha_inicio, zona_horaria, modo_prueba)
VALUES (
  '24 Días Contigo',
  'Cada día guarda un detalle, una palabra y un recuerdo.',
  '2026-12-01',
  'America/Caracas',
  FALSE
);

-- Guarda el id generado (normalmente 1 si la tabla estaba vacía)
SET @cal_id = LAST_INSERT_ID();

INSERT INTO dias_calendario
  (calendario_id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra, fecha_desbloqueo)
VALUES
(@cal_id, 1,  'El comienzo de algo nuestro', 'Hoy no empieza solo un calendario,\nempieza una cuenta lenta de razones.\nCada día que pase, quiero que recuerdes\nque hay alguien que te elige con calma.', 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=900&q=80&auto=format&fit=crop', 'Reemplaza esta foto por una de ustedes.', 'Nota: Tómate un momento para sonreír.', '2026-12-01'),
(@cal_id, 2,  'Tu presencia', 'Hay personas que llegan como ruido,\ny otras, como tú,\nque llegan como hogar.', NULL, NULL, 'Vale: Válido por una cena preparada por mí.', '2026-12-02'),
(@cal_id, 3,  'Lo que admiro de ti', 'Admiro tu fuerza cuando no te das cuenta,\ntu forma de seguir incluso en días pesados.', 'https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?w=900&q=80&auto=format&fit=crop', 'Un recuerdo que vale la pena guardar.', NULL, '2026-12-03'),
(@cal_id, 4,  'Una canción para ti', 'Si tuviera que describirte en sonido,\nserías esa melodía que no se olvida.', NULL, NULL, 'Canción: "Perfect" — Ed Sheeran.', '2026-12-04'),
(@cal_id, 5,  'En los detalles', 'El amor, el de verdad,\nno siempre grita.\nA veces se queda y cuida los detalles.', 'https://images.unsplash.com/photo-1474552226712-ac0f0961a954?w=900&q=80&auto=format&fit=crop', 'Los pequeños momentos también son grandes.', 'Recuerdo: Ese momento donde nos reímos sin razón.', '2026-12-05'),
(@cal_id, 6,  'Calma', 'Contigo aprendí que la calma también enamora.\nQue no todo tiene que ser urgente.', NULL, NULL, 'Vale: Una tarde sin prisas, sin pantallas.', '2026-12-06'),
(@cal_id, 7,  'Mi lugar favorito', 'He visto lugares bonitos,\npero ninguno me da la certeza que me da tu mano.', 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=900&q=80&auto=format&fit=crop', 'Cambia esta imagen por un lugar especial.', NULL, '2026-12-07'),
(@cal_id, 8,  'Lo que no digo a veces', 'A veces no digo todo lo que siento,\npero si alguna vez lo dudas: me importas.', NULL, NULL, 'Nota: Gracias por tu paciencia y por ser tú.', '2026-12-08'),
(@cal_id, 9,  'Tu sonrisa', 'Tu sonrisa tiene esa manera rara\nde poner orden en mi cabeza.', 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?w=900&q=80&auto=format&fit=crop', 'Aquí va una foto donde estés sonriendo.', 'Vale: Un café juntos, a la hora que quieras.', '2026-12-09'),
(@cal_id, 10, 'Constancia', 'No te prometo gestos perfectos,\nte prometo presencia.', NULL, NULL, 'Recuerdo: Aquel día difícil que superamos juntos.', '2026-12-10'),
(@cal_id, 11, 'La suerte que no busqué', 'Encontrarte fue de esas cosas\nque no sabía que necesitaba.', 'https://images.unsplash.com/photo-1501901609772-df0848060b33?w=900&q=80&auto=format&fit=crop', 'Un momento, una historia, nosotros.', NULL, '2026-12-11'),
(@cal_id, 12, 'Mitad del camino', 'Ya vamos a la mitad,\ny aún me queda tanto por decirte.\nGracias por estar.', NULL, NULL, 'Canción: "Die For You" — The Weeknd.', '2026-12-12'),
(@cal_id, 13, 'Tu manera de mirar', 'Hay miradas que pasan,\ny hay miradas que se quedan.', 'https://images.unsplash.com/photo-1474552226712-ac0f0961a954?w=900&q=80&auto=format&fit=crop', 'Sustituye por una foto favorita.', 'Vale: Una caminata al atardecer.', '2026-12-13'),
(@cal_id, 14, 'Equipo', 'Me gusta lo que somos cuando somos equipo.\nCuando elegimos el mismo lado.', NULL, NULL, 'Nota: Lo mío es contigo, en las buenas y en las difíciles.', '2026-12-14'),
(@cal_id, 15, 'Lo simple', 'No necesito grandes planes para sentirme bien contigo.\nBasta una risa compartida.', 'https://images.unsplash.com/photo-1523438885200-e635ba2c371e?w=900&q=80&auto=format&fit=crop', 'Lo simple también es extraordinario.', NULL, '2026-12-15'),
(@cal_id, 16, 'Respeto', 'Antes de todo, te respeto.\nY en ese respeto crece lo que siento por ti.', NULL, NULL, 'Recuerdo: Admiro cómo te enfrentas a lo que quieres.', '2026-12-16'),
(@cal_id, 17, 'Elegirte', 'Amarte no es solo sentir,\nes elegir.\nElegirte en lo cotidiano.', 'https://images.unsplash.com/photo-1511988617509-a57c8a288659?w=900&q=80&auto=format&fit=crop', 'Una foto juntos iría perfecta aquí.', 'Vale: Noche de película elegida por ti.', '2026-12-17'),
(@cal_id, 18, 'Refugio', 'En un mundo que corre tanto,\ntú eres pausa.', NULL, NULL, 'Canción: "Yellow" — Coldplay.', '2026-12-18'),
(@cal_id, 19, 'Gratitud', 'Hoy no pido nada, hoy agradezco.\nPor tu tiempo, por tu risa, por tu paciencia.', 'https://images.unsplash.com/photo-1494774157365-9e04c6720e47?w=900&q=80&auto=format&fit=crop', 'Gracias por cada recuerdo.', NULL, '2026-12-19'),
(@cal_id, 20, 'Lo que estamos construyendo', 'No sé todo lo que viene,\npero me gusta lo que estamos construyendo.', NULL, NULL, 'Nota: Prometo seguir cuidando lo nuestro.', '2026-12-20'),
(@cal_id, 21, 'Tu luz', 'Hay algo en ti que ilumina sin esfuerzo.\nEs presencia, es carácter.', 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=900&q=80&auto=format&fit=crop', 'Cambia esta foto por una que te encante.', 'Vale: Un plan sorpresa preparado por mí.', '2026-12-21'),
(@cal_id, 22, 'Cerca', 'Aunque no siempre estemos en el mismo lugar,\nhay formas de estar cerca.', NULL, NULL, 'Recuerdo: Piensa en nuestra próxima aventura.', '2026-12-22'),
(@cal_id, 23, 'Antes del último día', 'Mañana se abre el último detalle,\npero lo que siento no cabe en 24 días.', 'https://images.unsplash.com/photo-1469371670807-013ccf25f16a?w=900&q=80&auto=format&fit=crop', 'Casi llegamos al final... pero no de nosotros.', 'Canción: "All of Me" — John Legend.', '2026-12-23'),
(@cal_id, 24, '24 días, y lo que viene', 'Llegamos al día 24, pero no al final.\nLo que siento por ti no depende de una fecha.\nGracias por estos 24 días, y por todos los que aún no tienen número.', 'https://images.unsplash.com/photo-1529634806980-85c3dd6d34ac?w=900&q=80&auto=format&fit=crop', 'Reemplaza por la foto más especial de ustedes.', 'Vale especial: Una cita elegida por ti.', '2026-12-24');
