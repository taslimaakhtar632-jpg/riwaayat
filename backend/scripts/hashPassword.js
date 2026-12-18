/** Run: node scripts/hashPassword.js YourPassword */
const bcrypt = require('bcryptjs');
const pwd = process.argv[2] || 'Admin@123';
bcrypt.hash(pwd, 10).then(h => console.log(h));
