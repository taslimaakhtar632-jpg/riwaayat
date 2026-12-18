/** User model. Password hashes are never returned by public read methods. */
const db = require('../config/db');

function strip(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

const User = {
  async findById(id) {
    const [rows] = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    return strip(rows[0]);
  },

  async findByEmailWithHash(email) {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
    return rows[0] || null;
  },

  async findByPhoneWithHash(phone) {
    const [rows] = await db.query('SELECT * FROM users WHERE phone = ? LIMIT 1', [phone]);
    return rows[0] || null;
  },

  async findByIdentifierWithHash(identifier) {
    return identifier.includes('@')
      ? this.findByEmailWithHash(identifier.toLowerCase())
      : this.findByPhoneWithHash(identifier);
  },

  async create({ email = null, password_hash, full_name, phone = null, role = 'customer', country, city }) {
    const [result] = await db.query(
      `INSERT INTO users (email, password_hash, full_name, phone, role, country, city)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [email || null, password_hash, full_name, phone || null, role, country || null, city || null]
    );
    return this.findById(result.insertId);
  },

  async updatePassword(id, password_hash) {
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash, id]);
  },

  async updateProfile(id, { full_name, phone, country, city, preferred_currency }) {
    await db.query(
      `UPDATE users
          SET full_name = COALESCE(?, full_name),
              phone = COALESCE(?, phone),
              country = COALESCE(?, country),
              city = COALESCE(?, city),
              preferred_currency = COALESCE(?, preferred_currency)
        WHERE id = ?`,
      [full_name || null, phone || null, country || null, city || null, preferred_currency || null, id]
    );
    return this.findById(id);
  },

  async listAll({ role, limit = 200 } = {}) {
    const params = [];
    let sql = 'SELECT id, email, phone, full_name, role, country, is_active, created_at FROM users';
    if (role) { sql += ' WHERE role = ?'; params.push(role); }
    sql += ' ORDER BY id DESC LIMIT ?';
    params.push(Number(limit));
    const [rows] = await db.query(sql, params);
    return rows;
  },
};

module.exports = User;
