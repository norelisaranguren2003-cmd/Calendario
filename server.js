require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DEFAULT_CALENDARIO_ID = Number(process.env.DEFAULT_CALENDARIO_ID || 1);

app.use(cors());
app.use(express.json());

// Servir frontend estático
app.use(express.static(path.join(__dirname, "public")));

// ---------- Helpers ----------
function parseExtra(detalle) {
  // Convierte "Tipo: contenido" en { tipo, titulo, contenido } para el frontend.
  // Si no tiene prefijo, se trata como nota.
  if (!detalle) return null;
  const raw = String(detalle).trim();
  if (!raw) return null;
  const match = raw.match(/^(vale|cancion|canción|recuerdo|nota)\s*:\s*(.*)$/i);
  if (match) {
    let tipo = match[1].toLowerCase();
    if (tipo === "canción") tipo = "cancion";
    const contenido = match[2].trim();
    const titulos = { vale: "Vale romántico", cancion: "Canción", recuerdo: "Recuerdo", nota: "Nota" };
    return { tipo, titulo: titulos[tipo] || "Detalle", contenido };
  }
  return { tipo: "nota", titulo: "Detalle especial", contenido: raw };
}

function todayInTimezone(tz) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz || "America/Caracas" }).format(new Date());
  } catch {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
}

function isUnlocked(dayRow, calendario) {
  if (calendario.modo_prueba) return true;
  const todayStr = todayInTimezone(calendario.zona_horaria);
  return todayStr >= String(dayRow.fecha_desbloqueo).slice(0, 10);
}

function toDayPayload(row, calendario) {
  const unlocked = isUnlocked(row, calendario);
  return {
    id: row.id,
    dia: row.numero_dia,
    titulo: row.titulo_dia,
    poema: row.poema || "",
    foto: row.foto_url || "",
    fotoCaption: row.pie_de_foto || "",
    extra: parseExtra(row.detalle_extra),
    fechaDesbloqueo: String(row.fecha_desbloqueo).slice(0, 10),
    abierto: !!row.abierto,
    abiertoEn: row.abierto_en,
    desbloqueado: unlocked,
  };
}

// ---------- API ----------

// GET /api/calendarios/:id  -> calendario + 24 días
app.get("/api/calendarios/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "ID de calendario inválido" });
  }
  try {
    const [[calendario]] = await pool.query(
      "SELECT id, modo_prueba, zona_horaria FROM calendarios WHERE id = ?",
      [id]
    );
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado" });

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
        fechaInicio: String(calendario.fecha_inicio).slice(0, 10),
        zonaHoraria: calendario.zona_horaria,
        modoPrueba: !!calendario.modo_prueba,
      },
      dias: dias.map((r) => toDayPayload(r, calendario)),
    });
  } catch (err) {
    console.error("GET /api/calendarios/:id", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// GET /api/calendarios/:id/dias/:dia -> un día (solo si está desbloqueado)
app.get("/api/calendarios/:id/dias/:dia", async (req, res) => {
  const id = Number(req.params.id);
  const diaNum = Number(req.params.dia);
  if (!Number.isInteger(id) || !Number.isInteger(diaNum) || diaNum < 1 || diaNum > 24) {
    return res.status(400).json({ error: "Parámetros inválidos" });
  }
  try {
    const [[calendario]] = await pool.query(
      "SELECT id, modo_prueba FROM calendarios WHERE id = ?",
      [id]
    );
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado" });

    const [[row]] = await pool.query(
      `SELECT id, numero_dia, titulo_dia, poema, foto_url, pie_de_foto, detalle_extra,
              fecha_desbloqueo, abierto, abierto_en
       FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?`,
      [id, diaNum]
    );
    if (!row) return res.status(404).json({ error: "Día no encontrado" });

    const unlocked = isUnlocked(row, calendario);
    if (!unlocked) {
      return res.status(403).json({
        error: "Día bloqueado",
        fechaDesbloqueo: String(row.fecha_desbloqueo).slice(0, 10),
      });
    }
    res.json(toDayPayload(row, calendario));
  } catch (err) {
    console.error("GET dia", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// POST /api/calendarios/:id/dias/:dia/abrir -> marca día como abierto
app.post("/api/calendarios/:id/dias/:dia/abrir", async (req, res) => {
  const id = Number(req.params.id);
  const diaNum = Number(req.params.dia);
  if (!Number.isInteger(id) || !Number.isInteger(diaNum) || diaNum < 1 || diaNum > 24) {
    return res.status(400).json({ error: "Parámetros inválidos" });
  }
  try {
    const [[calendario]] = await pool.query(
      "SELECT id, modo_prueba, zona_horaria FROM calendarios WHERE id = ?",
      [id]
    );
    if (!calendario) return res.status(404).json({ error: "Calendario no encontrado" });

    const [[row]] = await pool.query(
      "SELECT id, fecha_desbloqueo, abierto FROM dias_calendario WHERE calendario_id = ? AND numero_dia = ?",
      [id, diaNum]
    );
    if (!row) return res.status(404).json({ error: "Día no encontrado" });

    if (!isUnlocked(row, calendario)) {
      return res.status(403).json({ error: "Día bloqueado" });
    }

    if (!row.abierto) {
      await pool.query(
        "UPDATE dias_calendario SET abierto = TRUE, abierto_en = NOW() WHERE id = ?",
        [row.id]
      );
    }

    const [[updated]] = await pool.query(
      "SELECT abierto, abierto_en FROM dias_calendario WHERE id = ?",
      [row.id]
    );
    res.json({ ok: true, abierto: !!updated.abierto, abiertoEn: updated.abierto_en });
  } catch (err) {
    console.error("POST abrir", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// Fallback SPA/static
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Calendario corriendo en http://localhost:${PORT}`);
  console.log(`API: http://localhost:${PORT}/api/calendarios/${DEFAULT_CALENDARIO_ID}`);
});
