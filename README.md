# Calendario Romántico - 24 Días (Node.js + MySQL)

Aplicación web tipo calendario de adviento romántico, con frontend elegante y backend Node.js/Express conectado a MySQL.

## Estructura

```text
Calendario/
├── public/               # Frontend estático
│   ├── index.html
│   ├── styles.css
│   └── app.js            # Consume la API
├── db.js                 # Pool de conexión MySQL (mysql2)
├── server.js             # API Express + sirve /public
├── schema.sql            # Crea BD y tablas
├── seed.sql              # Datos de ejemplo (24 días)
├── .env.example
├── package.json
└── README.md
```

## Requisitos

- Node.js 18+
- MySQL 8+ (o MariaDB compatible)

## Instalación

1. **Instalar dependencias**
   ```bash
   npm install
   ```

2. **Configurar entorno**
   ```bash
   copy .env.example .env
   ```
   Edita `.env` con tus credenciales MySQL, `DEFAULT_CALENDARIO_ID` y `ADMIN_PASSWORD` (clave exigida por el panel `/admin`).

3. **Crear base de datos y tablas**
   ```bash
   mysql -u root -p < schema.sql
   ```

4. **Cargar datos de ejemplo**
   ```bash
   mysql -u root -p calendario_romantico < seed.sql
   ```

5. **Iniciar servidor**
   ```bash
   npm start
   ```
   Abre `http://localhost:3000`. Para otro calendario: `http://localhost:3000/?id=1`.

## API

- `GET /api/calendarios/:id` — Devuelve calendario y sus 24 días (con `desbloqueado` calculado por servidor).
- `GET /api/calendarios/:id/dias/:dia` — Devuelve un día; `403` si está bloqueado.
- `POST /api/calendarios/:id/dias/:dia/abrir` — Marca `abierto=true` y `abierto_en=NOW()` (solo si desbloqueado).

## Lógica de desbloqueo

- El servidor calcula `desbloqueado` comparando la fecha actual con `fecha_desbloqueo` de cada día.
- Si `calendarios.modo_prueba = TRUE`, todos los días se devuelven desbloqueados.
- La columna `detalle_extra` acepta formato `"Tipo: contenido"` donde Tipo es `Vale`, `Cancion`, `Recuerdo` o `Nota`; el frontend lo renderiza con icono.

## Personalización

- **Contenido**: edita filas en `dias_calendario` (título, poema, foto_url, pie_de_foto, detalle_extra, fecha_desbloqueo).
- **Clave del admin**: define `ADMIN_PASSWORD` en `.env` (o como variable de entorno en el servidor) y escríbela en el panel `/admin`; sin clave, las rutas `/api/admin/*` responden error.
- **Modo prueba**: `UPDATE calendarios SET modo_prueba = TRUE WHERE id = 1;`
- **Fecha de inicio**: actualiza `fecha_inicio` en `calendarios` y las `fecha_desbloqueo` de los 24 días.
- **Fotos locales**: coloca archivos en `public/fotos/` y usa `foto_url` como `fotos/mi-foto.jpg`.
