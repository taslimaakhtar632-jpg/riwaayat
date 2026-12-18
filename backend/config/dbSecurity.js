const fs = require('fs');
const path = require('path');

module.exports = function dbSecurity() {
  const host = process.env.DB_HOST || 'localhost';

  if (
    process.env.DB_SSL === 'true' ||
    host.endsWith('.tidbcloud.com')
  ) {
    return {
      ssl: {
        rejectUnauthorized: true,
        verifyIdentity: true,
        minVersion: 'TLSv1.2'
      }
    };
  }

  const key = path.join(
    __dirname,
    '..',
    'mysql-public-key.pem'
  );

  return fs.existsSync(key)
    ? { serverPublicKey: fs.readFileSync(key, 'utf8') }
    : {};
};