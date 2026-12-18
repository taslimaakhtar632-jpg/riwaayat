/** Server-side customer cart with stock-aware quantity validation. */
const db = require('../config/db');
const Cart = {
  async list(userId) {
    const [rows] = await db.query(
      `SELECT ci.id, ci.qty, ci.size,
              p.id AS product_id, p.name, p.price_usd, p.primary_image,
              p.stock_status, p.stock_qty, p.is_active
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
        WHERE ci.user_id = ?
        ORDER BY ci.added_at DESC`, [userId]
    );
    const subtotal = rows.reduce((sum, row) => sum + Number(row.price_usd) * Number(row.qty), 0);
    return { items: rows, subtotal: Number(subtotal.toFixed(2)) };
  },

  async add(userId, { product_id, qty = 1, size = null }) {
    const productId = Number(product_id);
    const quantity = Number(qty);
    if (!Number.isSafeInteger(productId) || productId <= 0) throw Object.assign(new Error('Choose a valid product.'), { status: 422 });
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) throw Object.assign(new Error('Quantity must be between 1 and 20.'), { status: 422 });

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [[product]] = await conn.query(
        'SELECT id, stock_qty, stock_status, is_active FROM products WHERE id = ? FOR UPDATE', [productId]
      );
      if (!product || !product.is_active) throw Object.assign(new Error('This product is not available.'), { status: 404 });
      if (product.stock_status === 'pre-order') throw Object.assign(new Error('This item is available by pre-order. Use the Pre-order request option.'), { status: 409 });
      if (product.stock_status !== 'in-stock' || Number(product.stock_qty) < 1) throw Object.assign(new Error('This product is out of stock.'), { status: 409 });

      const [[existing]] = await conn.query(
        'SELECT id, qty FROM cart_items WHERE user_id = ? AND product_id = ? AND size <=> ? LIMIT 1 FOR UPDATE',
        [userId, productId, size || null]
      );
      const nextQty = Number(existing?.qty || 0) + quantity;
      if (nextQty > Number(product.stock_qty)) throw Object.assign(new Error(`Only ${product.stock_qty} item(s) are currently available.`), { status: 409 });

      if (existing) {
        await conn.query('UPDATE cart_items SET qty = ? WHERE id = ?', [nextQty, existing.id]);
      } else {
        await conn.query('INSERT INTO cart_items (user_id, product_id, qty, size) VALUES (?, ?, ?, ?)', [userId, productId, quantity, size || null]);
      }
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally { conn.release(); }
    return this.list(userId);
  },

  async setQty(userId, itemId, qty) {
    const quantity = Number(qty);
    if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > 20) throw Object.assign(new Error('Quantity must be between 0 and 20.'), { status: 422 });
    if (quantity === 0) return this.remove(userId, itemId);

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [[item]] = await conn.query(
        `SELECT ci.id, ci.product_id, p.stock_qty, p.stock_status, p.is_active
           FROM cart_items ci JOIN products p ON p.id = ci.product_id
          WHERE ci.id = ? AND ci.user_id = ? FOR UPDATE`, [itemId, userId]
      );
      if (!item) throw Object.assign(new Error('Cart item not found.'), { status: 404 });
      if (!item.is_active || item.stock_status !== 'in-stock') throw Object.assign(new Error('This product is not available in the ordinary cart.'), { status: 409 });
      if (quantity > Number(item.stock_qty)) throw Object.assign(new Error(`Only ${item.stock_qty} item(s) are currently available.`), { status: 409 });
      await conn.query('UPDATE cart_items SET qty = ? WHERE id = ? AND user_id = ?', [quantity, itemId, userId]);
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally { conn.release(); }
    return this.list(userId);
  },

  async remove(userId, itemId) {
    await db.query('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [itemId, userId]);
    return this.list(userId);
  },

  async clear(userId) {
    await db.query('DELETE FROM cart_items WHERE user_id = ?', [userId]);
  },
};
module.exports = Cart;
