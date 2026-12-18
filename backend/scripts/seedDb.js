/** Load demo seed data only into an empty Riwaayat database. */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    ...require('../config/dbSecurity')(),
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'riwaayat',
    multipleStatements: true,
  });
  try {
    const [[row]] = await conn.query('SELECT COUNT(*) AS total FROM users');
    if (Number(row.total) > 0) throw new Error('Seed aborted: users table is not empty. This script only seeds a fresh database.');
    const sql = fs.readFileSync(path.join(__dirname, '..', 'database', 'seed.sql'), 'utf8');
    await conn.query(sql);
    console.log('Demo seed data loaded. Change all seeded passwords before public deployment.');
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally { await conn.end(); }
})();
