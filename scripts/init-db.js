#!/usr/bin/env node
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const { baseConfig, DB_NAME } = require("../db-config");

const DEFAULT_DB_NAME = "calendario_romantico";

function splitSql(sql) {
  const statements = [];
  let current = "";
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    const next = sql[i + 1];

    if (lineComment) {
      if (char === "\n") lineComment = false;
      continue;
    }

    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        i += 1;
      }
      continue;
    }

    if (quote) {
      current += char;
      if (char === "\\" && next !== undefined) {
        current += next;
        i += 1;
        continue;
      }
      if (char === quote) {
        if (next === quote) {
          current += next;
          i += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }

    if (char === "-" && next === "-") {
      lineComment = true;
      i += 1;
      continue;
    }
    if (char === "#") {
      lineComment = true;
      continue;
    }
    if (char === "/" && next === "*") {
      blockComment = true;
      i += 1;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      current += char;
      continue;
    }
    if (char === ";") {
      const statement = current.trim();
      if (statement) statements.push(statement);
      current = "";
      continue;
    }
    current += char;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function readSql(fileName) {
  const filePath = path.join(__dirname, "..", fileName);
  const sql = fs.readFileSync(filePath, "utf8");
  return DB_NAME === DEFAULT_DB_NAME ? sql : sql.split(DEFAULT_DB_NAME).join(DB_NAME);
}

async function runSql(connection, sql) {
  const statements = splitSql(sql);
  for (const statement of statements) {
    await connection.query(statement);
  }
  return statements.length;
}

async function main() {
  console.log(`Conectando a ${baseConfig.host}:${baseConfig.port}${baseConfig.ssl ? " (TLS)" : ""}...`);
  const connection = await mysql.createConnection(baseConfig);

  try {
    const schemaCount = await runSql(connection, readSql("schema.sql"));
    console.log(`Esquema aplicado correctamente (${schemaCount} sentencias).`);

    const [[{ total: columnas }]] = await connection.query(
      `SELECT COUNT(*) AS total FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'dias_calendario' AND COLUMN_NAME = 'desbloqueado'`,
      [DB_NAME]
    );
    if (!Number(columnas)) {
      await connection.query("ALTER TABLE dias_calendario ADD COLUMN desbloqueado BOOLEAN NOT NULL DEFAULT FALSE");
      console.log("Columna desbloqueado agregada a dias_calendario.");
    }

    const [[{ total }]] = await connection.query(
      `SELECT COUNT(*) AS total FROM \`${DB_NAME.replace(/`/g, "``")}\`.calendarios`
    );

    if (Number(total) > 0) {
      console.log(`La base "${DB_NAME}" ya tiene ${total} calendario(s); no se insertaron datos de ejemplo.`);
      return;
    }

    const seedCount = await runSql(connection, readSql("seed.sql"));
    console.log(`Datos de ejemplo insertados (${seedCount} sentencias).`);
    console.log(`Base de datos lista. Inicia el servidor con: npm start`);
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("No se pudo inicializar la base de datos:");
    console.error(`${error.code ? `${error.code}: ` : ""}${error.message}`);
    if (/certificate|TLS|SSL/i.test(error.message || "")) {
      console.error("Sugerencia: define DB_SSL_CA con el certificado CA o revisa la configuración TLS de tu proveedor.");
    }
    process.exitCode = 1;
  });
}

module.exports = { splitSql };
