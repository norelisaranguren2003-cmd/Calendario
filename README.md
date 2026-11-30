# Calendario Romántico - 24 Días (Node.js + MySQL/TiDB)

Aplicación web tipo calendario de adviento romántico, con frontend elegante y backend Node.js/Express conectado a MySQL. Incluye panel de administración protegido y subida de fotos a Cloudinary.

## Stack

- Node.js 18+ / Express 4
- MySQL 8+ en local o **TiDB Cloud Starter** en producción (compatible con MySQL y con plan gratis)
- Cloudinary para almacenar las fotos (Render tiene disco efímero)
- Frontend estático servido por Express

## Estructura

```text
Calendario/
├── public/               # Frontend estático (index.html, admin.html)
├── scripts/
│   └── init-db.js        # Crea base, tablas y datos de ejemplo (idempotente)
├── db-config.js          # Configuración de conexión + TLS para TiDB
├── db.js                 # Pool de conexión MySQL (mysql2)
├── server.js             # API Express + sirve /public
├── schema.sql            # Solo estructura (DDL)
├── seed.sql              # Datos de ejemplo (24 días)
├── render.yaml           # Blueprint opcional para Render
├── .env.example
├── package.json
└── README.md
```

## Requisitos

- Node.js 18+
- MySQL 8+ local **o** una instancia gratuita de TiDB Cloud Starter
- Cuenta gratuita de Cloudinary para subir fotos desde el panel

## Opción A: ejecutar en local

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Crea tu `.env` a partir del ejemplo:
   ```bash
   copy .env.example .env
   ```
   En Windows también puedes usar `Copy-Item .env.example .env`.
3. Edita `.env` con tus datos de MySQL local:
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=tu_password
   DB_NAME=calendario_romantico
   DB_SSL=false
   ADMIN_PASSWORD=una_clave_larga_y_segura
   ```
   Completa también `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` si vas a subir fotos.
4. Crea la base, las tablas y los datos de ejemplo una sola vez:
   ```bash
   npm run db:init
   ```
5. Inicia el servidor:
   ```bash
   npm start
   ```
6. Abre:
   - Calendario: `http://localhost:3000/?id=1`
   - Admin: `http://localhost:3000/admin`
   - Salud: `http://localhost:3000/healthz`

> También puedes hacerlo manualmente con MySQL: `mysql -u root -p < schema.sql` y luego `mysql -u root -p calendario_romantico < seed.sql`. No ejecutes `seed.sql` dos veces o se duplicará el calendario.

## Opción B: despliegue gratis (TiDB Cloud + Render + Cloudinary)

### Paso 1: crear la base de datos en TiDB Cloud Starter

1. Crea una cuenta en <https://tidbcloud.com> y entra a **Create TiDB Cloud Starter**.
2. Elige el modo **MySQL-compatible** y el plan **Free** (no pide tarjeta).
3. Elige una región cercana a Render (por ejemplo AWS `us-east-1` / Virginia).
4. Entra a la instancia y pulsa **Connect**:
   - Tipo de conexión: **Public**
   - Guarda estos datos:
     - `Host`: termina en `.tidbcloud.com`
     - `Port`: `4000`
     - `User`: incluye el prefijo de tu instancia, por ejemplo `3pTAoNNegb47Uc8.root`
     - `Password`: pulsa **Generate Password** y guárdala
5. TiDB Cloud Starter exige TLS. La app lo activa automáticamente si el host termina en `.tidbcloud.com`; en Render también pondremos `DB_SSL=true`.
6. En **Settings > Networking**, las instancias nuevas suelen permitir todas las conexiones públicas. Si no es así, agrega `0.0.0.0` – `255.255.255.255` o usa **Add AWS Access**, porque Render Free no tiene IP de salida fija.

### Paso 2: crear Cloudinary (fotos)

1. Crea una cuenta gratis en <https://cloudinary.com>.
2. En el Dashboard copia:
   - `Cloud name`
   - `API Key`
   - `API Secret`
3. Las fotos se guardan en Cloudinary; en Render Free el sistema de archivos se borra en cada reinicio.

### Paso 3: inicializar la base de datos en TiDB

Con tu `.env` local apuntando a TiDB:

```env
DB_HOST=gateway01.us-east-1.prod.aws.tidbcloud.com
DB_PORT=4000
DB_USER=tu_prefijo.root
DB_PASSWORD=tu_password_de_tidb
DB_NAME=calendario_romantico
DB_SSL=true
ADMIN_PASSWORD=una_clave_larga_y_segura
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

Ejecuta una sola vez:

```bash
npm run db:init
```

El script crea la base `calendario_romantico`, las tablas y los 24 días solo si la base está vacía. Si prefieres no usar tu equipo, puedes pegar `schema.sql` y luego `seed.sql` en el editor SQL de TiDB Cloud (una sola vez). Al iniciar el servidor (también en Render) se agrega automáticamente la columna `desbloqueado` si tu base ya existía, así que no necesitas migrarla a mano.

### Paso 4: desplegar en Render

1. Sube el proyecto a GitHub (ya tienes el remoto configurado).
2. En <https://dashboard.render.com> pulsa **New > Web Service** y conecta el repositorio.
3. Configura:
   - **Runtime**: Node
   - **Plan**: Free
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/healthz`
4. Agrega estas variables de entorno:

| Variable | Valor |
| --- | --- |
| `DB_HOST` | Host de TiDB (`gateway01...tidbcloud.com`) |
| `DB_PORT` | `4000` |
| `DB_USER` | `tu_prefijo.root` |
| `DB_PASSWORD` | Password de TiDB |
| `DB_NAME` | `calendario_romantico` |
| `DB_SSL` | `true` |
| `TRUST_PROXY` | `true` |
| `DEFAULT_CALENDARIO_ID` | `1` |
| `ADMIN_PASSWORD` | Tu clave de administración (12+ caracteres) |
| `CLOUDINARY_CLOUD_NAME` | Tu cloud name |
| `CLOUDINARY_API_KEY` | Tu API key |
| `CLOUDINARY_API_SECRET` | Tu API secret |
| `NODE_VERSION` | `22.22.0` |

5. Pulsa **Deploy**. Cuando termine, abre:
   - Calendario: `https://tu-servicio.onrender.com/?id=1`
   - Admin: `https://tu-servicio.onrender.com/admin`
   - Salud: `https://tu-servicio.onrender.com/healthz`

> `render.yaml` ya contiene esta misma configuración. Si usas **New > Blueprint**, Render te pedirá solo los valores marcados como secretos.

### Paso 5: recomendaciones para el plan gratis

- Render Free **duerme tras 15 minutos sin visitas**. La primera petición después de dormir tarda cerca de 1 minuto. Si no quieres esperar, puedes usar un monitor gratuito como UptimeRobot apuntando a `/healthz` cada 5–10 minutos.
- Render Free incluye 750 horas de instancia al mes: alcanza para un servicio encendido 24/7, pero si se agotan se suspenden los servicios gratis.
- TiDB Cloud Starter Free incluye 5 GiB de almacenamiento y 50 millones de RU al mes; permite hasta 5 instancias gratis por organización.
- TiDB cierra conexiones inactivas (~340 s). El pool ya está configurado con `maxIdle=2` e `idleTimeout=60 s` para reciclarlas.
- No uses Render Postgres Free para esto: no es MySQL y además expira a los 30 días.
- El disco de Render Free es efímero: todas las fotos deben ir a Cloudinary o a una URL externa.

## Variables de entorno

| Variable | Descripción |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión MySQL/TiDB |
| `DB_SSL` | `true` para TiDB. Si se omite y el host termina en `.tidbcloud.com`, se activa solo |
| `DB_SSL_CA` | Opcional: certificado CA si tu proveedor lo requiere |
| `DB_SSL_REJECT_UNAUTHORIZED` | Opcional: `false` solo para pruebas locales con certificados autofirmados |
| `DB_CONNECTION_LIMIT`, `DB_MAX_IDLE`, `DB_IDLE_TIMEOUT` | Ajustes del pool |
| `PORT` | Puerto del servidor (Render lo asigna automáticamente) |
| `TRUST_PROXY` | `true` detrás de Render para IP real, rate limit y HTTPS |
| `DEFAULT_CALENDARIO_ID` | Calendario que se muestra por defecto (normalmente `1`) |
| `ADMIN_PASSWORD` | Clave para `/admin` y `/api/admin/*` |
| `CLOUDINARY_*` | Subida de imágenes desde el panel |

## API

- `GET /healthz` — Estado del servicio y de la base de datos.
- `GET /api/admin/config` — Indica si `ADMIN_PASSWORD` está configurado (sin revelarlo).
- `GET /api/calendario/:id` — Calendario y sus 24 días (con `desbloqueado` tal como lo dejó el admin).
- `GET /api/calendario/:id/dia/:num` — Un día; responde `403` si sigue bloqueado.
- `POST /api/calendario/:id/dia/:num/abrir` — Marca el día como abierto (solo si el admin lo desbloqueó).
- `GET /api/admin/calendarios` — Lista de calendarios (requiere `x-admin-password`).
- `GET /api/admin/calendario/:id/dias` — Días para edición (requiere `x-admin-password`).
- `POST /api/admin/calendario/:id/dia/:num` — Crea/actualiza un día, con foto opcional (requiere `x-admin-password`).
- `POST /api/admin/calendario/:id/dia/:num/desbloquear` — `{ "desbloqueado": true|false }` (requiere `x-admin-password`).
- `POST /api/admin/calendario/:id/desbloquear-todos` — `{ "desbloqueado": true|false }` (requiere `x-admin-password`).
- `POST /api/admin/calendario/:id/dia/:num/cerrar` — Quita la marca de abierto (requiere `x-admin-password`).

## Lógica de desbloqueo

- **Solo el administrador decide** qué regalos están desbloqueados, desde `/admin` → «Control de regalos». La fecha `fecha_desbloqueo` es solo una referencia y ya no desbloquea nada automáticamente.
- Un regalo sigue bloqueado hasta que el admin lo desbloquea; al desbloquearlo **no** se marca como abierto.
- «Ver regalo» en el panel muestra el contenido sin llamar a `/abrir`, así que revisarlo no cambia su estado. Si ya se marcó como abierto, usa «Marcar cerrado».
- La columna `detalle_extra` acepta `"Tipo: contenido"`, donde Tipo es `Vale`, `Cancion`, `Recuerdo` o `Nota`; el frontend lo renderiza con icono.

## Personalización

- **Contenido**: edítalo desde `/admin` o directamente en `dias_calendario` (título, poema, foto_url, pie_de_foto, detalle_extra, fecha_desbloqueo).
- **Fecha de inicio**: actualiza `fecha_inicio` en `calendarios`; el panel calcula la fecha sugerida de cada día al crear uno nuevo.
- **Clave del admin**: define `ADMIN_PASSWORD` en `.env` o en Render (Dashboard → Environment). Si cambia, Render redespliega automáticamente. Escribe la contraseña exacta en `/admin`, sin espacios extra.
- **Desbloqueo**: entra a `/admin`, carga el calendario y usa «Desbloquear» / «Desbloquear todos». Para corregir un regalo abierto por error, «Marcar cerrado».
- **Fotos locales**: si no usas Cloudinary, coloca archivos en `public/fotos/` y usa `foto_url` como `fotos/mi-foto.jpg` (en Render Free se pierden al reiniciar).
