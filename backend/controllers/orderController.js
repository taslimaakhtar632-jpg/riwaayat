const Order = require('../models/Order');
const db = require('../config/db');

exports.placeOrder = async (_req, _res, next) => {
  // All paid orders must be created by paymentController after PayPal capture
  // verification. This prevents direct API calls from creating unpaid/fake paid orders.
  return next({ status: 410, message: 'Direct order creation is disabled. Complete the verified PayPal checkout.' });
};

exports.myOrders = async (req, res, next) => {
  try { res.json({ orders: await Order.listForUser(req.user.id) }); }
  catch (error) { next(error); }
};

exports.getOne = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return next({ status: 404, message: 'Order not found.' });
    if (req.user.role !== 'admin' && Number(order.user_id) !== Number(req.user.id)) return next({ status: 403, message: 'Forbidden.' });
    res.json({ order });
  } catch (error) { next(error); }
};

exports.track = async (req, res, next) => {
  try {
    let order = await Order.findByNumber(req.params.orderNumber);
    if(!order || (req.user.role!=='admin'&&Number(order.user_id)!==Number(req.user.id))){const admin=req.user.role==='admin';const [rows]=await db.query('SELECT order_number FROM orders WHERE tracking_number=?'+(admin?'':' AND user_id=?')+' LIMIT 2',admin?[req.params.orderNumber]:[req.params.orderNumber,req.user.id]);if(rows.length===1)order=await Order.findByNumber(rows[0].order_number);}
    if (!order) return next({ status: 404, message: 'Order not found.' });
    if(req.user.role!=='admin' && Number(order.user_id)!==Number(req.user.id))return next({status:404,message:'Order not found.'});
    res.json({ order_number: order.order_number, status: order.status, tracking_number: order.tracking_number,
      tracking_carrier: order.tracking_carrier, estimated_delivery: order.estimated_delivery,
      history: order.history, items: order.items });
  } catch (error) { next(error); }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { status, note, tracking_number, tracking_carrier } = req.body || {};
    if (!status) return next({ status: 422, message: 'Status is required.' });
    if (req.user.role === 'vendor') {
      const [[vendor]] = await db.query('SELECT id FROM vendors WHERE user_id = ? LIMIT 1', [req.user.id]);
      if (!vendor) return next({ status: 403, message: 'No vendor profile is linked to this account.' });
      const [[foreignItems]] = await db.query(
        `SELECT COUNT(*) AS total
           FROM order_items oi JOIN products p ON p.id = oi.product_id
          WHERE oi.order_id = ? AND p.vendor_id <> ?`, [req.params.id, vendor.id]
      );
      const [[ownItems]] = await db.query(
        `SELECT COUNT(*) AS total
           FROM order_items oi JOIN products p ON p.id = oi.product_id
          WHERE oi.order_id = ? AND p.vendor_id = ?`, [req.params.id, vendor.id]
      );
      if (!Number(ownItems.total) || Number(foreignItems.total)) return next({ status: 403, message: 'You can only update orders containing exclusively your own products.' });
    }
    const order = await Order.setStatus(req.params.id, status, note, { tracking_number, tracking_carrier });
    res.json({ order });
  } catch (error) { next(error); }
};
