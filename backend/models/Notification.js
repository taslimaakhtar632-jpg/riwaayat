/**
 * Notification model — in-app alerts for order/shipping/delivery/message events.
 */
const db = require('../config/db');

const Notification = {
  async create({ user_id, type = 'system', title, body = null, link = null }) {
    if (!user_id || !title) return null;
    const [r] = await db.query(
      `INSERT INTO notifications (user_id, type, title, body, link)
       VALUES (?, ?, ?, ?, ?)`,
      [user_id, type, title, body, link]
    );
    return r.insertId;
  },

  async list(userId, { limit = 30 } = {}) {
    const [rows] = await db.query(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
      [userId, Number(limit)]
    );
    const [[{ unread }]] = await db.query(
      `SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0`,
      [userId]
    );
    return { items: rows, unread };
  },

  async unreadCount(userId) {
    const [[{ unread }]] = await db.query(
      `SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0`,
      [userId]
    );
    return unread;
  },

  async markRead(userId, id) {
    await db.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
  },

  async markAllRead(userId) {
    await db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
  },
};

module.exports = Notification;
