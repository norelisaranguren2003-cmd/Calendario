require("dotenv").config();
const crypto = require("crypto");
const path = require("path");
const express = require("express");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const streamifier = require("streamifier");
const pool = require("./db");
const { DB_NAME } = require("./db-config");

const app = express();
const PORT = process.env.PORT || 3000;
const DEFAULT_CALENDARIO_ID = Number(process.env.DEFAULT_CALENDARIO_ID || 1);
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || "");
if (ADMIN_PASSWORD && ADMIN_PASSWORD.length < 12) console.warn("ADMIN_PASSWORD es corta; usa al menos 12 caracteres.");

const cloudinaryConfig = Object.fromEntries(
  Object.entries({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  }).filter(([, value]) => value)
);
cloudinary.config(cloudinaryConfig);
const cloudinaryReady =
  Boolean(process.env.CLOUDINARY_URL) ||
  Boolean(cloudinaryConfig.cloud_name && cloudinaryConfig.api_key && cloudinaryConfig.api_secret);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.has(String(file.mimetype || "").toLowerCase())) return cb(null, true);
    cb(new Error("Solo se permiten imágenes (jpg, png, webp, gif, avif)."));
  },
});

function uploadToCloudinary(fileBuffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "calendario-navideno", resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    streamifier.createReadStream(fileBuffer).pipe(stream);
  });
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return "image/png";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.toString("ascii", 0, 3) === "GIF") return "image/gif";
  if (buffer.toString("ascii", 4, 8) === "ftyp" && ["avif", "avis"].includes(buffer.toString("ascii", 8, 12))) return "image/avif";
  return null;
}

function safeImageUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > 2048) return null;
  if (/^\/(?!\/)/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function safeEqual(a, b) {
  const left = crypto.createHash("sha256").update(String(a)).digest();
  const right = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

const attempts = new Map();

function rateLimit(scope, max, windowMs, shouldCount = () => true) {
  return (req, res, next) => {
    const key = `${scope}:${req.ip}`;
    const now = Date.now();
    if (!shouldCount(req)) {
      attempts.delete(key);
      return next();
    }
    const entry = attempts.get(key);
    if (!entry || now - entry.start >= windowMs) {
      attempts.set(key, { start: now, count: 1 });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.start + windowMs - now) / 1000)));
      return res.status(429).json({ error: "Demasiadas peticiones. Intenta de nuevo más tarde." });
    }
    next();
  };
}

const adminRateLimit = rateLimit("admin", 10, 15 * 60 * 1000, (req) => {
  if (!ADMIN_PASSWORD) return false;
  const pass = req.get("x-admin-password");
  return !pass || !safeEqual(pass, ADMIN_PASSWORD);
});
const publicRateLimit = rateLimit("abrir", 120, 60 * 1000);

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (now - entry.start > 15 * 60 * 1000) attempts.delete(key);
  }
}, 60 * 1000).unref();

if (String(process.env.TRUST_PROXY || "").toLowerCase() === "true") app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
  if (req.secure) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
app.use(express.json({ limit: "32kb" }));
app.use(express.urlencoded({ extended: true, limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public"), { index: false, dotfiles: "deny" }));
app.get("/api/admin/config", (_req, res) => res.json({ adminPasswordConfigured: Boolean(ADMIN_PASSWORD) }));
app.use("/api/admin", adminRateLimit);

app.get("/healthz", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch (err) {
    console.error("Health check:", err.message);
    res.status(503).json({ ok: false });
  }
});

function todayInZone(timeZone) {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: timeZone || "America/Caracas" });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function toDateString(value) {
  if (!value) return null;
  return String(value).slice(0, 10);
}

function isUnlocked(dayRow) {
  return !!dayRow.desbloqueado;
}

function parseExtra(detalle) {
  if (!detalle) return null;
  const raw = String(detalle).trim();
  if (!raw) return null;
  const m = raw.match(/^(vale|cancion|canción|recuerdo|nota)\s*:\s*(.*)$/i);
  if (m) {
    let tipo = m[1].toLowerCase();
    if (tipo === "canción") tipo = "cancion";
    const titulos = { vale: "Vale romántico", cancion: "Canción", recuerdo: "Recuerdo", nota: "Nota" };
    return { tipo, titulo: titulos[tipo], contenido: m[2].trim() };
  }
  return { tipo: "nota", titulo: "Detalle especial", contenido: raw };
}

function toPublicDay(row) {
  const unlocked = isUnlocked(row);
  const base = {
    id: row.id,
    dia: row.numero_dia,
    titulo: row.titulo_dia,
    fechaDesbloqueo: toDateString(row.fecha_desbloqueo),
    abierto: !!row.abierto,
    abiertoEn: row.abierto_en || null,
    desbloqueado: unlocked,
  };
  if (!unlocked) {
    return { ...base, poema: null, foto: null, fotoCaption: null, extra: null };
  }
  return {
    ...base,
    poema: row.poema || "",
    foto: row.foto_url || "",
    fotoCaption: row.pie_de_foto || "",
    extra: parseExtra(row.detalle_extra),
  };
}

function requireAdmin(req, res, next) {
  if (!ADMIN_PASSWORD) return res.status(500).json({ error: "ADMIN_PASSWORD no está configurado en el servidor." });
  const pass = req.get("x-admin-password");
  if (!pass || !safeEqual(pass, ADMIN_PASSWORD)) return res.status(401).json({ error: "Contraseña de administración inválida." });
  next();
}

async function getCalendario(id) {
  const [[calendario]] = await pool.query(
    "SELECT id, titulo, subtitulo, fecha_inicio, zona_horaria, modo_prueba FROM calendarios WHERE id = ?",
    [id]
  );
  return calendario;
}

// --- Public API ---
app.get("/api/calendario/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "ID inválido." });
  try {
    const calendario = await getCalendario(id);
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado." });
    const [dias] = await pool.query(
      `SELECT id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra,
              fecha_desbloqueo, desbloqueado, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? ORDER BY numero_dia ASC`,
      [id]
    );
    res.json({
      calendario: {
        id: calendario.id,
        titulo: calendario.titulo,
        subtitulo: calendario.subtitulo,
        fechaInicio: toDateString(calendario.fecha_inicio),
        zonaHoraria: calendario.zona_horaria,
        hoy: todayInZone(calendario.zona_horaria),
      },
      dias: dias.map((r) => toPublicDay(r)),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.get("/api/calendario/:id/dia/:num", async (req, res) => {
  const id = Number(req.params.id);
  const num = Number(req.params.num);
  if (!Number.isInteger(id) || !Number.isInteger(num) || num < 1 || num > 24) {
    return res.status(400).json({ error: "Parámetros inválidos." });
  }
  try {
    const calendario = await getCalendario(id);
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado." });
    const [[row]] = await pool.query(
      `SELECT id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra,
              fecha_desbloqueo, desbloqueado, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?`,
      [id, num]
    );
    if (!row) return res.status(404).json({ error: "Día no encontrado." });
    const payload = toPublicDay(row);
    if (!payload.desbloqueado) return res.status(403).json({ error: "Día bloqueado.", fechaDesbloqueo: payload.fechaDesbloqueo });
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.post("/api/calendario/:id/dia/:num/abrir", publicRateLimit, async (req, res) => {
  const id = Number(req.params.id);
  const num = Number(req.params.num);
  if (!Number.isInteger(id) || !Number.isInteger(num) || num < 1 || num > 24) {
    return res.status(400).json({ error: "Parámetros inválidos." });
  }
  try {
    const calendario = await getCalendario(id);
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado." });
    const [[row]] = await pool.query(
      "SELECT id, desbloqueado, abierto FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?",
      [id, num]
    );
    if (!row) return res.status(404).json({ error: "Día no encontrado." });
    if (!isUnlocked(row)) return res.status(403).json({ error: "Día bloqueado." });
    if (!row.abierto) {
      await pool.query("UPDATE dias_calendario SET abierto = TRUE, abierto_en = NOW() WHERE id = ?", [row.id]);
    }
    const [[updated]] = await pool.query("SELECT abierto, abierto_en FROM dias_calendario WHERE id = ?", [row.id]);
    res.json({ ok: true, abierto: !!updated.abierto, abiertoEn: updated.abierto_en });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

// --- Admin API ---
app.get("/api/admin/calendarios", requireAdmin, async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT id, titulo, subtitulo, fecha_inicio, zona_horaria, modo_prueba FROM calendarios ORDER BY id DESC");
    res.json(rows.map((r) => ({ ...r, fecha_inicio: toDateString(r.fecha_inicio), modo_prueba: !!r.modo_prueba })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.get("/api/admin/calendario/:id/dias", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "ID inválido." });
  try {
    const [rows] = await pool.query(
      `SELECT id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra,
              fecha_desbloqueo, desbloqueado, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? ORDER BY numero_dia ASC`,
      [id]
    );
    res.json(rows.map((r) => ({
      ...r,
      fecha_desbloqueo: toDateString(r.fecha_desbloqueo),
      desbloqueado: !!r.desbloqueado,
      abierto: !!r.abierto,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.post("/api/admin/calendario/:id/dia/:num", requireAdmin, upload.single("foto"), async (req, res) => {
  const id = Number(req.params.id);
  const num = Number(req.params.num);
  if (!Number.isInteger(id) || !Number.isInteger(num) || num < 1 || num > 24) {
    return res.status(400).json({ error: "Parámetros inválidos." });
  }
  const titulo = String(req.body.titulo_dia || "").trim();
  const poema = String(req.body.poema || "").trim();
  const pie = String(req.body.pie_de_foto || "").trim();
  const detalle = String(req.body.detalle_extra || "").trim();
  const fecha = String(req.body.fecha_desbloqueo || "").trim();
  const fotoUrlBody = safeImageUrl(req.body.foto_url);
  if (!titulo || titulo.length > 150) return res.status(400).json({ error: "El título del día es obligatorio (máx. 150 caracteres)." });
  if (poema.length > 8000 || pie.length > 255 || detalle.length > 500) return res.status(400).json({ error: "Uno de los campos excede la longitud permitida." });
  if (!isValidDateString(fecha)) return res.status(400).json({ error: "fecha_desbloqueo debe ser una fecha válida YYYY-MM-DD." });
  if (req.body.foto_url && !fotoUrlBody) return res.status(400).json({ error: "La URL de la foto debe ser https:// o una ruta local." });

  try {
    if (req.file && !cloudinaryReady) {
      return res.status(503).json({
        error: "Cloudinary no está configurado. Define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.",
      });
    }

    let fotoUrl = fotoUrlBody;
    if (req.file) {
      const detected = detectImageMime(req.file.buffer);
      if (!detected || detected !== String(req.file.mimetype).toLowerCase()) {
        return res.status(400).json({ error: "El archivo no es una imagen válida." });
      }
      const result = await uploadToCloudinary(req.file.buffer);
      fotoUrl = result.secure_url;
    }

    const calendario = await getCalendario(id);
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado." });
    const [existing] = await pool.query(
      "SELECT id FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?",
      [id, num]
    );
    if (existing.length) {
      await pool.query(
        `UPDATE dias_calendario
         SET titulo_dia=?, poema=?, foto_url=COALESCE(?, foto_url), pie_de_foto=?, detalle_extra=?, fecha_desbloqueo=?
         WHERE calendario_id=? AND numero_dia=?`,
        [titulo, poema || null, fotoUrl, pie || null, detalle || null, fecha, id, num]
      );
    } else {
      await pool.query(
        `INSERT INTO dias_calendario
         (calendario_id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra, fecha_desbloqueo, abierto, abierto_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, FALSE, NULL)`,
        [id, num, titulo, poema || null, fotoUrl, pie || null, detalle || null, fecha]
      );
    }
    const [[saved]] = await pool.query(
      `SELECT id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra,
              fecha_desbloqueo, desbloqueado, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?`,
      [id, num]
    );
    res.json({ ok: true, dia: {
      ...saved,
      fecha_desbloqueo: toDateString(saved.fecha_desbloqueo),
      desbloqueado: !!saved.desbloqueado,
      abierto: !!saved.abierto,
    } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

function parseDayParams(req) {
  const id = Number(req.params.id);
  const num = Number(req.params.num);
  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(num) || num < 1 || num > 24) return null;
  return { id, num };
}

function parseBool(value) {
  return value === true || value === "true" || value === 1 || value === "1";
}

app.post("/api/admin/calendario/:id/dia/:num/desbloquear", requireAdmin, async (req, res) => {
  const params = parseDayParams(req);
  if (!params) return res.status(400).json({ error: "Parámetros inválidos." });
  const desbloqueado = parseBool(req.body?.desbloqueado);
  try {
    const [[row]] = await pool.query(
      "SELECT id FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?",
      [params.id, params.num]
    );
    if (!row) return res.status(404).json({ error: "Guarda el día antes de desbloquearlo." });
    await pool.query("UPDATE dias_calendario SET desbloqueado = ? WHERE id = ?", [desbloqueado ? 1 : 0, row.id]);
    res.json({ ok: true, desbloqueado });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.post("/api/admin/calendario/:id/desbloquear-todos", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "ID inválido." });
  const desbloqueado = parseBool(req.body?.desbloqueado);
  try {
    await pool.query("UPDATE dias_calendario SET desbloqueado = ? WHERE calendario_id = ?", [desbloqueado ? 1 : 0, id]);
    res.json({ ok: true, desbloqueado });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.post("/api/admin/calendario/:id/dia/:num/cerrar", requireAdmin, async (req, res) => {
  const params = parseDayParams(req);
  if (!params) return res.status(400).json({ error: "Parámetros inválidos." });
  try {
    const result = await pool.query(
      "UPDATE dias_calendario SET abierto = FALSE, abierto_en = NULL WHERE calendario_id = ? AND numero_dia = ?",
      [params.id, params.num]
    );
    if (!result[0].affectedRows) return res.status(404).json({ error: "Día no encontrado." });
    res.json({ ok: true, abierto: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.use("/api", (_req, res) => res.status(404).json({ error: "Endpoint no encontrado." }));

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError || err.message?.includes("imágenes")) {
    return res.status(400).json({ error: err.message });
  }
  if (err.status === 400 || err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Petición inválida." });
  }
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor." });
});

app.get("/admin", (_req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

async function ensureSchema() {
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'dias_calendario' AND COLUMN_NAME = 'desbloqueado'`,
    [DB_NAME]
  );
  if (Number(total)) return;
  await pool.query("ALTER TABLE dias_calendario ADD COLUMN desbloqueado BOOLEAN NOT NULL DEFAULT FALSE");
  console.log("Esquema actualizado: columna desbloqueado agregada.");
}

async function start() {
  try {
    await ensureSchema();
  } catch (err) {
    console.error("No se pudo preparar la base de datos:", err.message);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`Calendario en http://localhost:${PORT}`);
    console.log(`Admin en http://localhost:${PORT}/admin`);
    console.log(`API: http://localhost:${PORT}/api/calendario/${DEFAULT_CALENDARIO_ID}`);
    console.log(`Cloudinary: ${cloudinaryReady ? "configurado" : "no configurado (subidas deshabilitadas)"}`);
  });

  function shutdown(signal) {
    console.log(`${signal} recibido, cerrando servidor...`);
    server.close(async () => {
      try {
        await pool.end();
      } catch (err) {
        console.error(err.message);
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start();
