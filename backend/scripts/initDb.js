/** Create a fresh development database from schema.sql. Destructive by design. */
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
    multipleStatements: true,
  });
  try {
    const schema = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
    console.warn('WARNING: schema.sql drops and recreates the riwaayat database.');
    await conn.query(schema);
    console.log('Riwaayat schema created. Run npm run db:migrate and then npm run db:seed.');
  } catch (error) {
    console.error('Database initialisation failed:', error.message);
    process.exitCode = 1;
  } finally { await conn.end(); }
})();
