require("dotenv").config();
const path = require("path");
const express = require("express");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const streamifier = require("streamifier");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const DEFAULT_CALENDARIO_ID = Number(process.env.DEFAULT_CALENDARIO_ID || 1);
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || "");

const cloudinaryConfig = Object.fromEntries(
  Object.entries({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  }).filter(([, value]) => value)
);
cloudinary.config(cloudinaryConfig);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.mimetype)) return cb(null, true);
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

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

function todayInCaracas() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Caracas" });
}

function toDateString(value) {
  if (!value) return null;
  return String(value).slice(0, 10);
}

function isUnlocked(dayRow, calendario) {
  if (calendario.modo_prueba) return true;
  return todayInCaracas() >= toDateString(dayRow.fecha_desbloqueo);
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

function toPublicDay(row, calendario) {
  const unlocked = isUnlocked(row, calendario);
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
  const pass = req.get("x-admin-password") || req.body?.admin_password || req.query?.admin_password;
  if (!ADMIN_PASSWORD) return res.status(500).json({ error: "ADMIN_PASSWORD no está configurado en el servidor." });
  if (!pass || String(pass) !== ADMIN_PASSWORD) return res.status(401).json({ error: "Contraseña de administración inválida." });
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
              fecha_desbloqueo, abierto, abierto_en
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
        modoPrueba: !!calendario.modo_prueba,
        hoy: todayInCaracas(),
      },
      dias: dias.map((r) => toPublicDay(r, calendario)),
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
              fecha_desbloqueo, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?`,
      [id, num]
    );
    if (!row) return res.status(404).json({ error: "Día no encontrado." });
    const payload = toPublicDay(row, calendario);
    if (!payload.desbloqueado) return res.status(403).json({ error: "Día bloqueado.", fechaDesbloqueo: payload.fechaDesbloqueo });
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.post("/api/calendario/:id/dia/:num/abrir", async (req, res) => {
  const id = Number(req.params.id);
  const num = Number(req.params.num);
  if (!Number.isInteger(id) || !Number.isInteger(num) || num < 1 || num > 24) {
    return res.status(400).json({ error: "Parámetros inválidos." });
  }
  try {
    const calendario = await getCalendario(id);
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado." });
    const [[row]] = await pool.query(
      "SELECT id, fecha_desbloqueo, abierto FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?",
      [id, num]
    );
    if (!row) return res.status(404).json({ error: "Día no encontrado." });
    if (!isUnlocked(row, calendario)) return res.status(403).json({ error: "Día bloqueado." });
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
      `SELECT id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra, fecha_desbloqueo, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? ORDER BY numero_dia ASC`,
      [id]
    );
    res.json(rows.map((r) => ({ ...r, fecha_desbloqueo: toDateString(r.fecha_desbloqueo), abierto: !!r.abierto })));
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
  const fotoUrlBody = String(req.body.foto_url || "").trim();
  if (!titulo) return res.status(400).json({ error: "El título del día es obligatorio." });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return res.status(400).json({ error: "fecha_desbloqueo debe ser YYYY-MM-DD." });

  try {
    let fotoUrl = fotoUrlBody || null;
    if (req.file) {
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
      `SELECT id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra, fecha_desbloqueo, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?`,
      [id, num]
    );
    res.json({ ok: true, dia: { ...saved, fecha_desbloqueo: toDateString(saved.fecha_desbloqueo), abierto: !!saved.abierto } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.post("/api/admin/calendario/:id/modo-prueba", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const modo = !!req.body.modo_prueba;
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "ID inválido." });
  try {
    await pool.query("UPDATE calendarios SET modo_prueba = ? WHERE id = ?", [modo, id]);
    res.json({ ok: true, modo_prueba: modo });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor." });
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError || err.message?.includes("imágenes")) {
    return res.status(400).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor." });
});

app.get("/admin", (_req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => {
  console.log(`Calendario en http://localhost:${PORT}`);
  console.log(`Admin en http://localhost:${PORT}/admin.html`);
  console.log(`API: http://localhost:${PORT}/api/calendario/${DEFAULT_CALENDARIO_ID}`);
});
