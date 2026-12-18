/**
 * MySQL connection pool — single source of truth for DB access.
 * Used by every Model in /models.
 */
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  ...require('./dbSecurity')(),
    password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'riwaayat',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  decimalNumbers: true,
  // Return DATE columns (expected_date, estimated_delivery) as 'YYYY-MM-DD'
  // strings so they are never shifted by the server/browser time zone.
  dateStrings: ['DATE'],
  charset: 'utf8mb4_unicode_ci',
});

pool.getConnection()
  .then((c) => { c.release(); console.log('[db] MySQL pool ready'); })
  .catch((e) => console.error('[db] MySQL connection failed:', e.message));

module.exports = pool;
