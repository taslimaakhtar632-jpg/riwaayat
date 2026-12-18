/**
 * Admin endpoints — store overview, customers, vendors, orders and behaviour.
 */
const db = require('../config/db');
const Order = require('../models/Order');
const User = require('../models/User');
const Recommend = require('../models/Recommend');

exports.allUsers = async (_req, res, next) => {
  try { res.json({ users: await User.listAll({ limit: 500 }) }); } catch (e) { next(e); }
};

exports.allOrders = async (_req, res, next) => {
  try { res.json({ orders: await Order.listAll(req.query) }); } catch (e) { next(e); }
};

exports.allVendors = async (_req, res, next) => {
  try {
    const [vendors] = await db.query(
      `SELECT v.id, v.user_id, v.business_name, v.origin_country, v.description,
              v.logo_url, v.is_verified, v.rating, v.created_at,
              u.full_name, u.email
         FROM vendors v
         JOIN users u ON u.id = v.user_id
        ORDER BY v.created_at DESC`
    );
    res.json({ vendors });
  } catch (e) { next(e); }
};

exports.setVendorVerification = async (req, res, next) => {
  try {
    const value = req.body?.is_verified;
    if (![true, false, 1, 0].includes(value)) {
      return next({ status: 422, message: 'is_verified must be true or false.' });
    }
    const [result] = await db.query(
      'UPDATE vendors SET is_verified = ? WHERE id = ?',
      [value ? 1 : 0, req.params.id]
    );
    if (!result.affectedRows) return next({ status: 404, message: 'Vendor not found.' });
    const [[vendor]] = await db.query(
      `SELECT v.id, v.business_name, v.is_verified, v.origin_country, v.rating,
              u.full_name, u.email
         FROM vendors v JOIN users u ON u.id = v.user_id
        WHERE v.id = ? LIMIT 1`,
      [req.params.id]
    );
    res.json({ vendor });
  } catch (e) { next(e); }
};

exports.dashboard = async (_req, res, next) => {
  try {
    const [[users]] = await db.query("SELECT COUNT(*) AS total FROM users WHERE role='customer'");
    const [[vendors]] = await db.query('SELECT COUNT(*) AS total FROM vendors');
    const [[products]] = await db.query('SELECT COUNT(*) AS total FROM products WHERE is_active = 1');
    const [[orders]] = await db.query("SELECT COUNT(*) AS total, COALESCE(SUM(total_usd),0) AS revenue FROM orders WHERE payment_status='paid'");
    let testRevenue = { total: 0, count: 0 };
    try {
      [[testRevenue]] = await db.query(
        "SELECT COALESCE(SUM(amount_usd),0) AS total, COUNT(*) AS count FROM payment_transactions WHERE mode = 'test' AND status = 'completed'"
      );
    } catch { /* ledger table not created yet */ }
    const [[preOrders]] = await db.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(status = 'reserved'), 0) AS awaiting_review,
              COALESCE(SUM(status IN ('reserved','in-production','ready')), 0) AS open
         FROM pre_orders`
    );
    const [topProducts] = await db.query(
      `SELECT p.id, p.name, p.primary_image, p.total_sold, p.price_usd
         FROM products p
        WHERE p.is_active = 1
        ORDER BY p.total_sold DESC LIMIT 5`
    );
    res.json({
      customers: users.total,
      vendors: vendors.total,
      products: products.total,
      orders: orders.total,
      revenue_usd: Number(orders.revenue) || 0,
      test_revenue_usd: Number(testRevenue.total) || 0,
      test_payments: Number(testRevenue.count) || 0,
      pre_orders: Number(preOrders.total) || 0,
      pre_orders_open: Number(preOrders.open) || 0,
      pre_orders_new: Number(preOrders.awaiting_review) || 0,
      top_products: topProducts,
    });
  } catch (e) { next(e); }
};

// Customer behaviour aggregates browsing and demand signals.
exports.behavior = async (_req, res, next) => {
  try {
    const [mostViewed] = await db.query(
      `SELECT p.id, p.name, p.primary_image, COUNT(pv.id) AS views
         FROM product_views pv JOIN products p ON p.id = pv.product_id
        GROUP BY p.id ORDER BY views DESC LIMIT 8`
    );
    const [byCategory] = await db.query(
      `SELECT category, COUNT(*) AS views FROM product_views
        GROUP BY category ORDER BY views DESC`
    );
    const [trending] = await db.query(
      `SELECT p.id, p.name, p.primary_image, COUNT(pv.id) AS views
         FROM product_views pv JOIN products p ON p.id = pv.product_id
        WHERE pv.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
        GROUP BY p.id ORDER BY views DESC LIMIT 5`
    );
    const [wishlistHot] = await db.query(
      `SELECT p.id, p.name, COUNT(w.id) AS saves
         FROM wishlist_items w JOIN products p ON p.id = w.product_id
        GROUP BY p.id ORDER BY saves DESC LIMIT 5`
    );
    const [[totals]] = await db.query('SELECT COUNT(*) AS total_views FROM product_views');
    res.json({
      total_views: totals.total_views,
      most_viewed: mostViewed,
      views_by_category: byCategory,
      trending_7d: trending,
      most_wishlisted: wishlistHot,
    });
  } catch (e) { next(e); }
};

// AI recommendation engine summary: signals used, demand and liked-together pairs.
exports.aiInsights = async (_req, res, next) => {
  try { res.json(await Recommend.insights()); } catch (e) { next(e); }
};

// Merchant payment ledger: every captured payment (PayPal sandbox/live and test mode).
exports.payments = async (_req, res, next) => {
  try {
    const [transactions] = await db.query(
      `SELECT pt.id, pt.order_id, pt.provider, pt.mode, pt.payer_id, pt.transaction_id, pt.amount_usd,
              pt.currency, pt.status, pt.created_at, o.order_number, o.status AS order_status,
              u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
         FROM payment_transactions pt
         JOIN orders o ON o.id = pt.order_id
         JOIN users u ON u.id = pt.user_id
        ORDER BY pt.created_at DESC, pt.id DESC LIMIT 300`
    );
    const sum = (mode) => transactions.filter(t => t.mode === mode && t.status === 'completed').reduce((total, t) => total + Number(t.amount_usd), 0);
    res.json({
      summary: {
        test_balance_usd: Number(sum('test').toFixed(2)),
        paypal_balance_usd: Number((sum('sandbox') + sum('live')).toFixed(2)),
        live_balance_usd: Number(sum('live').toFixed(2)),
        count: transactions.length,
        test_count: transactions.filter(t => t.mode === 'test').length,
      },
      test_mode_enabled: require('../config/paypal').testModeEnabled(),
      transactions,
    });
  } catch (e) { next(e); }
};


// Anonymous UAT survey responses; accessible only through the admin router.
exports.uatSurvey = async (_req, res, next) => {
  try {
    const UatSurvey = require('../models/UatSurvey');
    const [responses, total] = await Promise.all([UatSurvey.listRecent(500), UatSurvey.count()]);
    res.json({ total, responses });
  } catch (e) { next(e); }
};

exports.installments=async(_req,res,next)=>{try{const [items]=await db.query(`SELECT i.id,i.pre_order_id,i.phase,i.amount_cents/100 AS amount_usd,i.mode,i.paid_at,i.provider_order_id,i.capture_id,p.name AS product_name,u.full_name AS customer_name FROM pre_order_installments i JOIN pre_orders po ON po.id=i.pre_order_id JOIN products p ON p.id=po.product_id JOIN users u ON u.id=po.user_id ORDER BY i.id DESC LIMIT 500`);res.json({items});}catch(e){next(e);}};
