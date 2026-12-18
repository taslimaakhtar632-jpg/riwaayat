/**
 * Messaging model — conversations between a customer and a vendor.
 * A conversation is keyed on (customer_id, vendor_id, product_id).
 */
const db = require('../config/db');
const Notification = require('./Notification');
const {enqueue}=require('../utils/emailAlerts');

const Message = {
  // Resolve vendors.id for a given vendor user_id
  async vendorIdForUser(userId) {
    const [[v]] = await db.query('SELECT id FROM vendors WHERE user_id = ?', [userId]);
    return v?.id || null;
  },

  async findOrCreateConversation({ customer_id, vendor_id, product_id = null, subject = null }) {
    const [rows] = await db.query(
      `SELECT * FROM conversations
        WHERE customer_id = ? AND vendor_id = ?
          AND ((product_id IS NULL AND ? IS NULL) OR product_id = ?)
        LIMIT 1`,
      [customer_id, vendor_id, product_id, product_id]
    );
    if (rows[0]) return rows[0];

    const [r] = await db.query(
      `INSERT INTO conversations (customer_id, vendor_id, product_id, subject)
       VALUES (?, ?, ?, ?)`,
      [customer_id, vendor_id, product_id, subject]
    );
    const [[conv]] = await db.query('SELECT * FROM conversations WHERE id = ?', [r.insertId]);
    return conv;
  },

  // List conversations for a user (auto-detects whether they're customer or vendor).
  async listForUser(userId, role) {
    if (role === 'vendor' || role === 'admin') {
      const vendorId = await this.vendorIdForUser(userId);
      if (!vendorId) return [];
      const [rows] = await db.query(
        `SELECT cv.*, u.full_name AS customer_name, p.name AS product_name,
                (SELECT body FROM messages m WHERE m.conversation_id = cv.id ORDER BY m.created_at DESC LIMIT 1) AS last_body,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = cv.id AND m.is_read = 0 AND m.sender_role = 'customer') AS unread
           FROM conversations cv
           JOIN users u ON u.id = cv.customer_id
           LEFT JOIN products p ON p.id = cv.product_id
          WHERE cv.vendor_id = ?
          ORDER BY cv.last_message_at DESC`,
        [vendorId]
      );
      return rows;
    }
    const [rows] = await db.query(
      `SELECT cv.*, v.business_name AS vendor_name, p.name AS product_name,
              (SELECT body FROM messages m WHERE m.conversation_id = cv.id ORDER BY m.created_at DESC LIMIT 1) AS last_body,
              (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = cv.id AND m.is_read = 0 AND m.sender_role <> 'customer') AS unread
         FROM conversations cv
         JOIN vendors v ON v.id = cv.vendor_id
         LEFT JOIN products p ON p.id = cv.product_id
        WHERE cv.customer_id = ?
        ORDER BY cv.last_message_at DESC`,
      [userId]
    );
    return rows;
  },

  async getConversation(convId) {
    const [[conv]] = await db.query('SELECT * FROM conversations WHERE id = ?', [convId]);
    return conv || null;
  },

  async canAccess(conv, userId, role) {
    if (!conv) return false;
    if (role === 'admin') return false;
    if (role === 'customer' && Number(conv.customer_id) === Number(userId)) return true;
    if (role === 'vendor') {
      const vendorId = await this.vendorIdForUser(userId);
      return Number(vendorId) === Number(conv.vendor_id);
    }
    return false;
  },

  async listMessages(convId) {
    const [rows] = await db.query(
      `SELECT m.*, u.full_name AS sender_name
         FROM messages m JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = ? ORDER BY m.created_at ASC`,
      [convId]
    );
    return rows;
  },

  async send(convId, { sender_id, sender_role, body }) {
    const [r] = await db.query(
      `INSERT INTO messages (conversation_id, sender_id, sender_role, body)
       VALUES (?, ?, ?, ?)`,
      [convId, sender_id, sender_role, body]
    );
    await db.query('UPDATE conversations SET last_message_at = CURRENT_TIMESTAMP WHERE id = ?', [convId]);

    // Notify the other party.
    const conv = await this.getConversation(convId);
    if (conv) {
      if (sender_role === 'customer') {
        const [[vu]] = await db.query('SELECT user_id FROM vendors WHERE id = ?', [conv.vendor_id]);
        if (vu) await Notification.create({
          user_id: vu.user_id, type: 'message',
          title: 'New customer message',
          body: body.slice(0, 120),
          link: `/messages/${convId}`,
        });
      } else {
        await Notification.create({
          user_id: conv.customer_id, type: 'message',
          title: 'New reply from vendor',
          body: body.slice(0, 120),
          link: `/messages/${convId}`,
        });
      }
    }
    try { if (conv) { const [[v]]=await db.query('SELECT user_id FROM vendors WHERE id=?',[conv.vendor_id]); const recipient=sender_role==='customer'?v?.user_id:conv.customer_id; if(recipient)await enqueue(recipient,`/messages/${convId}`); } } catch(e){console.error('[message email]',e.message);}
    const [[msg]] = await db.query('SELECT * FROM messages WHERE id = ?', [r.insertId]);
    return msg;
  },

  async markRead(convId, readerRole) {
    // Reader marks the OTHER side's messages as read.
    const other = readerRole === 'customer' ? "sender_role = 'customer'" : "sender_role <> 'customer'";
    const cond = readerRole === 'customer' ? "sender_role <> 'customer'" : "sender_role = 'customer'";
    await db.query(`UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND ${cond}`, [convId]);
    void other;
  },
};

module.exports = Message;
