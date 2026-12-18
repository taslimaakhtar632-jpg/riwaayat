/**
 * Vendor dashboard endpoints — list own products, orders containing those products, basic stats.
 */
const db = require('../config/db');

async function vendorIdFor(userId) {
  const [[v]] = await db.query('SELECT id FROM vendors WHERE user_id = ?', [userId]);
  return v?.id || null;
}

exports.myProducts = async (req, res, next) => {
  try {
    const vid = await vendorIdFor(req.user.id);
    if (!vid) return next({ status: 403, message: 'No vendor profile' });
    const [rows] = await db.query(
      "SELECT p.*,CASE WHEN r.decision='pending' THEN 'pending' WHEN r.decision='rejected' THEN 'rejected' WHEN p.is_active=1 THEN 'approved' ELSE 'archived' END AS approval_status,r.reason AS rejection_reason FROM products p LEFT JOIN product_reviews r ON r.product_id=p.id WHERE p.vendor_id=? ORDER BY p.created_at DESC",
      [vid]
    );
    res.json({ items: rows });
  } catch (e) { next(e); }
};

exports.myOrders = async (req, res, next) => {
  try {
    const vid = await vendorIdFor(req.user.id);
    if (!vid) return next({ status: 403, message: 'No vendor profile' });

    const [rows] = await db.query(
      `SELECT o.id, o.order_number, o.status, o.payment_status,
              SUM(oi.qty * oi.unit_price_usd) AS vendor_subtotal_usd,
              o.currency, o.shipping_country, o.created_at, o.tracking_number, o.tracking_carrier
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         JOIN products p     ON p.id = oi.product_id
        WHERE p.vendor_id = ?
        GROUP BY o.id, o.order_number, o.status, o.payment_status, o.currency, o.shipping_country, o.created_at, o.tracking_number, o.tracking_carrier
        ORDER BY o.created_at DESC LIMIT 100`,
      [vid]
    );
    res.json({ orders: rows });
  } catch (e) { next(e); }
};

exports.stats = async (req, res, next) => {
  try {
    const vid = await vendorIdFor(req.user.id);
    if (!vid) return next({ status: 403, message: 'No vendor profile' });

    const [[products]] = await db.query(
      'SELECT COUNT(*) AS total, SUM(stock_qty) AS total_stock FROM products WHERE vendor_id = ? AND is_active=1',
      [vid]
    );
    const [[sales]] = await db.query(
      `SELECT COUNT(DISTINCT o.id) AS orders, COALESCE(SUM(oi.qty * oi.unit_price_usd), 0) AS revenue
         FROM orders o JOIN order_items oi ON oi.order_id = o.id
         JOIN products p ON p.id = oi.product_id
        WHERE p.vendor_id = ? AND o.payment_status = 'paid'`,
      [vid]
    );
    res.json({
      products_count: products.total,
      total_stock: products.total_stock || 0,
      orders_count: sales.orders,
      total_revenue_usd: Number(sales.revenue) || 0,
    });
  } catch (e) { next(e); }
};
