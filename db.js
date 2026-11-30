const mysql = require("mysql2/promise");
const { baseConfig, DB_NAME } = require("./db-config");

const connectionLimit = Math.max(1, Number(process.env.DB_CONNECTION_LIMIT || 5));
const maxIdle = Math.min(connectionLimit, Math.max(1, Number(process.env.DB_MAX_IDLE || 2)));

const pool = mysql.createPool({
  ...baseConfig,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit,
  maxIdle,
  idleTimeout: Number(process.env.DB_IDLE_TIMEOUT || 60000),
  queueLimit: 0,
  dateStrings: true,
});

module.exports = pool;
