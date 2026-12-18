/**
 * Pre-orders for out-of-stock / made-to-order products.
 *
 * Flow: customer submits a request -> it is saved in `pre_orders` with status
 * "reserved" -> vendor and every administrator are notified -> admin (or the
 * owning vendor) sets the expected delivery date and moves the status through
 * reserved -> in-production -> ready -> converted. Every change is written to
 * `pre_order_history`, which the customer sees as a tracking timeline.
 */
const db = require('../config/db');
const Notification = require('../models/Notification');
const {assertTransition}=require('../utils/installmentRules');
const {enqueue}=require('../utils/emailAlerts');

const STATUSES = ['reserved', 'in-production', 'ready', 'converted', 'cancelled'];
const ALLOWED_STATUSES = new Set(STATUSES);
const STATUS_LABEL = {
  reserved: 'Reserved', 'in-production': 'In production', ready: 'Ready to ship',
  converted: 'Shipped / converted to order', cancelled: 'Cancelled',
};

function ymd(value) {
  if (!value) return null;
  if (value instanceof Date) return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  return String(value).slice(0, 10);
}

function fail(status, message) { return Object.assign(new Error(message), { status }); }

async function vendorIdFor(userId) {
  const [[vendor]] = await db.query('SELECT id FROM vendors WHERE user_id = ? LIMIT 1', [userId]);
  return vendor?.id || null;
}

/** History is best-effort: a missing table must never block the pre-order itself. */
async function addHistory(preOrderId, status, { expected_date = null, note = null, changed_by = null } = {}) {
  try {
    await db.query(
      'INSERT INTO pre_order_history (pre_order_id, status, expected_date, note, changed_by) VALUES (?, ?, ?, ?, ?)',
      [preOrderId, status, expected_date, note, changed_by]
    );
  } catch (error) { console.error('[pre-order] history not recorded:', error.message); }
}

async function historyFor(ids) {
  if (!ids.length) return new Map();
  try {
    const [rows] = await db.query(
      `SELECT pre_order_id, status, expected_date, note, created_at
         FROM pre_order_history WHERE pre_order_id IN (?) ORDER BY created_at ASC, id ASC`, [ids]
    );
    const map = new Map();
    rows.forEach(row => {
      if (!map.has(row.pre_order_id)) map.set(row.pre_order_id, []);
      map.get(row.pre_order_id).push(row);
    });
    return map;
  } catch { return new Map(); }
}

async function notifyAdmins(payload) {
  try {
    const [admins] = await db.query("SELECT id FROM users WHERE role = 'admin' AND is_active = 1");
    await Promise.all(admins.map(async admin => {await Notification.create({ ...payload, user_id: admin.id });await enqueue(admin.id,payload.link||'/admin/dashboard',db,{subject:payload.title,message:payload.body});}));
  } catch (error) { console.error('[notification] admin pre-order alert failed:', error.message); }
}

const LIST_SELECT = `
  SELECT po.id, po.user_id, po.product_id, po.qty, po.size, po.expected_date,
         po.deposit_paid, po.status, po.notes, po.created_at,
         p.name AS product_name, p.primary_image, p.price_usd, p.vendor_id,
         b.total_cents/100 AS total_usd,
         (SELECT COALESCE(SUM(i.amount_cents),0)/100 FROM pre_order_installments i WHERE i.pre_order_id=po.id AND i.paid_at IS NOT NULL) AS paid_usd,
         (SELECT i.mode FROM pre_order_installments i WHERE i.pre_order_id=po.id LIMIT 1) AS installment_mode,
         (SELECT COUNT(*) FROM pre_order_installments i WHERE i.pre_order_id=po.id AND i.paid_at IS NOT NULL) AS paid_installments,
         u.full_name AS customer_name, u.email, u.phone,
         v.business_name AS vendor_name
    FROM pre_orders po
    LEFT JOIN pre_order_billing b ON b.pre_order_id=po.id
    INNER JOIN products p ON p.id = po.product_id
    INNER JOIN users u ON u.id = po.user_id
    INNER JOIN vendors v ON v.id = p.vendor_id`;

exports.create = async (req, res, next) => {
  try {
    if (req.user.role !== 'customer') {
      throw fail(403, 'Pre-orders are placed from a customer account. Please sign in as a customer (admin and vendor accounts manage pre-orders from their dashboards).');
    }
    const productId = Number(req.body?.product_id);
    const qty = Number(req.body?.qty || 1);
    const size = req.body?.size ? String(req.body.size).trim().slice(0, 20) : null;
    const notes = String(req.body?.notes || '').trim().slice(0, 1000) || null;
    if (!Number.isSafeInteger(productId) || productId <= 0) throw fail(422, 'Choose a valid product.');
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 20) throw fail(422, 'Quantity must be between 1 and 20.');

    const [[product]] = await db.query(
      `SELECT p.id, p.name, p.price_usd, p.stock_status, p.stock_qty, p.is_active, p.sizes, v.user_id AS vendor_user_id
         FROM products p JOIN vendors v ON v.id = p.vendor_id
        WHERE p.id = ? LIMIT 1`, [productId]
    );
    if (!product || !product.is_active) throw fail(404, 'Product not found.');

    // A product can be pre-ordered when it is marked "pre-order", or when it is
    // an ordinary product that has run out of stock (stock quantity 0).
    const outOfStock = product.stock_status === 'in-stock' && Number(product.stock_qty) <= 0;
    if (product.stock_status !== 'pre-order' && !outOfStock) {
      throw fail(409, product.stock_status === 'sold-out'
        ? 'This product is sold out and is not open for pre-order.'
        : 'This product is in stock. Add it to your cart instead.');
    }
    let sizes = product.sizes;
    if (typeof sizes === 'string') { try { sizes = JSON.parse(sizes); } catch { sizes = []; } }
    if (Array.isArray(sizes) && sizes.length && size && !sizes.includes(size)) throw fail(422, 'Choose one of the available sizes.');

    const cents = Math.round(Number(product.price_usd)*100)*qty;
    if (!Number.isSafeInteger(cents)||cents<2||cents>4294967295) throw fail(422,'Invalid pre-order total.');
    const conn = await db.getConnection(); let result;
    try { await conn.beginTransaction();
      [result] = await conn.query(`INSERT INTO pre_orders (user_id, product_id, qty, size, status, notes) VALUES (?, ?, ?, ?, 'reserved', ?)`, [req.user.id, productId, qty, size, notes]);
      await conn.query('INSERT INTO pre_order_billing(pre_order_id,total_cents) VALUES (?,?)',[result.insertId,cents]);
      await conn.commit();
    } catch(e) { await conn.rollback(); throw e; } finally { conn.release(); }
    await addHistory(result.insertId, 'reserved', { note: 'Pre-order request received.', changed_by: req.user.id });

    const [[pre_order]] = await db.query(`${LIST_SELECT} WHERE po.id = ?`, [result.insertId]);
    const alert = {
      type: 'order', title: 'New pre-order request',
      body: `PO-${result.insertId}: ${qty} × ${product.name}${size ? ` (size ${size})` : ''} from ${pre_order.customer_name}.`,
    };
    try { await Notification.create({ ...alert, user_id: product.vendor_user_id, link: '/vendor/dashboard' });await enqueue(product.vendor_user_id,'/vendor/dashboard',db,{subject:alert.title,message:alert.body}); }
    catch (error) { console.error('[notification] vendor pre-order alert failed:', error.message); }
    await notifyAdmins({ ...alert, link: '/admin/dashboard' });
    try {
      await Notification.create({
        user_id: req.user.id, type: 'order', title: 'Pre-order received',
        body: `PO-${result.insertId}: we have reserved ${product.name}. The expected delivery date will appear in My Account once confirmed.`,
        link: '/account?tab=preorders',
      });
    } catch { /* customer confirmation is optional */ }

    res.status(201).json({ pre_order });
  } catch (error) { next(error); }
};

exports.mine = async (req, res, next) => {
  try {
    if (req.user.role !== 'customer') return res.json({ pre_orders: [] });
    const [pre_orders] = await db.query(`${LIST_SELECT} WHERE po.user_id = ? ORDER BY po.created_at DESC, po.id DESC`, [req.user.id]);
    const history = await historyFor(pre_orders.map(item => item.id));
    res.json({ pre_orders: pre_orders.map(item => ({ ...item, history: history.get(item.id) || [] })) });
  } catch (error) { next(error); }
};

/** Admin sees every pre-order; a vendor sees pre-orders for its own products. */
exports.list = async (req, res, next) => {
  try {
    let rows;
    if (req.user.role === 'admin') {
      [rows] = await db.query(`${LIST_SELECT} ORDER BY po.created_at DESC, po.id DESC`);
    } else {
      const vendorId = await vendorIdFor(req.user.id);
      if (!vendorId) throw fail(403, 'No vendor profile.');
      [rows] = await db.query(`${LIST_SELECT} WHERE p.vendor_id = ? ORDER BY po.created_at DESC, po.id DESC`, [vendorId]);
    }
    const history = await historyFor(rows.map(item => item.id));
    const counts = Object.fromEntries(STATUSES.map(status => [status, rows.filter(item => item.status === status).length]));
    res.json({ pre_orders: rows.map(item => ({ ...item, history: history.get(item.id) || [] })), counts });
  } catch (error) { next(error); }
};

exports.update = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status, expected_date, notes } = req.body || {};
    if (!Number.isSafeInteger(id) || id <= 0) throw fail(400, 'A valid pre-order ID is required.');
    if (!ALLOWED_STATUSES.has(status)) throw fail(422, `Invalid status. Allowed: ${STATUSES.join(', ')}.`);
    if (expected_date && !/^\d{4}-\d{2}-\d{2}$/.test(expected_date)) throw fail(422, 'Expected date must use YYYY-MM-DD.');

    const [[existing]] = await db.query(
      `SELECT po.id, po.user_id, po.status, po.expected_date, p.vendor_id
         FROM pre_orders po JOIN products p ON p.id = po.product_id WHERE po.id = ? LIMIT 1`, [id]
    );
    if (!existing) throw fail(404, 'Pre-order not found.');
    if (req.user.role === 'vendor') {
      const vendorId = await vendorIdFor(req.user.id);
      if (!vendorId || Number(vendorId) !== Number(existing.vendor_id)) throw fail(403, 'You can only update pre-orders for your own products.');
    }

    const conn=await db.getConnection();
    try { await conn.beginTransaction();
      const [[current]]=await conn.query('SELECT status FROM pre_orders WHERE id=? FOR UPDATE',[id]);
      const [[bill]]=await conn.query('SELECT * FROM pre_order_billing WHERE pre_order_id=?',[id]);
      const [payments]=await conn.query('SELECT * FROM pre_order_installments WHERE pre_order_id=?',[id]);
      if (!current || ['cancelled','converted'].includes(current.status) && status!==current.status) throw fail(409,'Closed requests cannot be reopened.');
      if(bill)assertTransition(current.status,status,payments);
      await conn.query('UPDATE pre_orders SET status = ?, expected_date = COALESCE(?, expected_date), notes = COALESCE(?, notes) WHERE id = ?', [status, expected_date || null, notes == null ? null : String(notes).trim(), id]); await conn.commit();
    } catch(e){await conn.rollback();throw e;}finally{conn.release();}
    const [[pre_order]] = await db.query(`${LIST_SELECT} WHERE po.id = ? LIMIT 1`, [id]);
    const dateText = ymd(pre_order.expected_date);
    const previousDate = ymd(existing.expected_date);
    const statusChanged = existing.status !== status;
    const dateChanged = dateText !== previousDate;

    if (statusChanged || dateChanged) {
      await addHistory(id, status, {
        expected_date: dateText,
        note: statusChanged ? `Status changed to ${STATUS_LABEL[status]}.` : `Expected delivery date set to ${dateText}.`,
        changed_by: req.user.id,
      });
      await Notification.create({
        user_id: existing.user_id, type: status === 'converted' ? 'shipping' : 'order', title: 'Pre-order update',
        body: `PO-${id} · ${pre_order.product_name}: ${STATUS_LABEL[status]}${dateText ? ` · expected ${dateText}` : ''}.`,
        link: '/account?tab=preorders',
      });
      try {await enqueue(existing.user_id,'/account?tab=preorders&po='+id,db,{subject:status==='ready'?'Your pre-order is ready':'Pre-order updated',message:status==='ready'?'Your pre-order PO-'+id+' is ready. Sign in to pay the remaining balance.':'PO-'+id+' status: '+status});} catch(e){console.error('[pre-order email]',e.message);}
    }
    const history = await historyFor([id]);
    res.json({ pre_order: { ...pre_order, history: history.get(id) || [] } });
  } catch (error) { next(error); }
};

/** A customer can cancel their own request while it is still only reserved. */
exports.cancelMine = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [[existing]] = await db.query('SELECT id, user_id, status FROM pre_orders WHERE id = ? LIMIT 1', [id]);
    if (!existing || Number(existing.user_id) !== Number(req.user.id)) throw fail(404, 'Pre-order not found.');
    if (existing.status !== 'reserved') throw fail(409, 'This pre-order is already being prepared. Please message the vendor to change it.');
    const conn=await db.getConnection();try{await conn.beginTransaction();const [[row]]=await conn.query('SELECT status FROM pre_orders WHERE id=? FOR UPDATE',[id]);const [[pending]]=await conn.query('SELECT COUNT(*) AS n FROM pre_order_installments WHERE pre_order_id=?',[id]);if(row.status!=='reserved'||pending.n)throw fail(409,'A payment session or preparation exists; contact support.');await conn.query("UPDATE pre_orders SET status='cancelled' WHERE id=?",[id]);await conn.commit();}catch(e){await conn.rollback();throw e;}finally{conn.release();}
    await addHistory(id, 'cancelled', { note: 'Cancelled by customer.', changed_by: req.user.id });
    res.json({ ok: true });
  } catch (error) { next(error); }
};
