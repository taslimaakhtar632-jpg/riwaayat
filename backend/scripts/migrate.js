/** Apply the non-destructive Riwaayat feature and checkout migrations. */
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
    for (const version of ['migration_v2.sql', 'migration_v3.sql', 'migration_v4.sql', 'migration_v5.sql', 'migration_v6.sql', 'migration_v7.sql', 'migration_v8.sql']) {
      const sql = fs.readFileSync(path.join(__dirname, '..', 'database', version), 'utf8');
      console.log(`Applying ${version} ...`);
      await conn.query(sql.replace(/^USE riwaayat;\s*$/gmi, ""));
      console.log(`${version} applied.`);
    }
  } catch (e) {
    console.error('Migration failed:', e.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
})().catch(e => { console.error(`Database connection failed: ${e.message || e.code}. Start MySQL and check backend/.env (host, port, database and credentials).`); process.exitCode = 1; });
