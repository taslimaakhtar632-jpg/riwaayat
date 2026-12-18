const db = require('../config/db');

const Wishlist = {
  async list(userId) {
    const [rows] = await db.query(
      `SELECT w.id, w.added_at,
              p.id AS product_id, p.name, p.price_usd, p.primary_image, p.stock_status
         FROM wishlist_items w
         JOIN products p ON p.id = w.product_id
        WHERE w.user_id = ? AND p.is_active=1
        ORDER BY w.added_at DESC`,
      [userId]
    );
    return { items: rows };
  },

  async add(userId, productId) {
    await db.query(
      `INSERT IGNORE INTO wishlist_items (user_id, product_id) VALUES (?, ?)`,
      [userId, productId]
    );
    return this.list(userId);
  },

  async remove(userId, productId) {
    await db.query(
      'DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?',
      [userId, productId]
    );
    return this.list(userId);
  },
};

module.exports = Wishlist;
