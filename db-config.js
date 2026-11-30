require("dotenv").config();

const DB_HOST = process.env.DB_HOST || "localhost";
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_USER = process.env.DB_USER || "root";
const DB_PASSWORD = process.env.DB_PASSWORD || "";
const DB_NAME = process.env.DB_NAME || "calendario_romantico";

function buildSsl() {
  const mode = String(process.env.DB_SSL || "").trim().toLowerCase();
  if (["false", "off", "disabled", "disable", "0", "no"].includes(mode)) return undefined;

  const tidbHost = /\.tidbcloud\.com$/i.test(DB_HOST);
  const enabled = ["true", "1", "yes", "on", "required", "require"].includes(mode) || (mode === "" && tidbHost);
  if (!enabled) return undefined;

  const ssl = { minVersion: "TLSv1.2" };
  if (process.env.DB_SSL_CA) ssl.ca = String(process.env.DB_SSL_CA).replace(/\\n/g, "\n");
  if (String(process.env.DB_SSL_REJECT_UNAUTHORIZED || "").toLowerCase() === "false") {
    ssl.rejectUnauthorized = false;
  }
  return ssl;
}

const baseConfig = {
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  charset: "utf8mb4",
  connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT || 10000),
  enableKeepAlive: false,
  ssl: buildSsl(),
};

module.exports = { baseConfig, DB_NAME, DB_HOST, buildSsl };
