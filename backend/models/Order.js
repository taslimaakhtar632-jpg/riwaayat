/** Order model. Paid orders are created only from a verified PayPal capture. */
const db = require('../config/db');
const {alert}=require('../utils/commerceAlerts');

const STATUS_COPY = {
  pending: 'Your order has been placed and is awaiting confirmation.',
  processing: 'Your order is now being prepared.',
  ready: 'Your order is ready for shipment.',
  shipped: 'Your order has been shipped and is on its way.',
  delivered: 'Your order has been delivered.',
  cancelled: 'Your order has been cancelled.',
  refunded: 'Your order has been refunded.',
};

function genOrderNumber() {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = require('crypto').randomBytes(3).toString('hex').toUpperCase();
  return `RW-${ts}-${rnd}`;
}

const Order = {
  async placePaid(userId, payload) {
    const { items, shipping, paypal_order_id, paypal_capture_id, currency = 'USD', shipping_usd = 15, checkout_session_id } = payload;
    // payment = { mode: 'test' | 'sandbox' | 'live', payer_id } for the Admin -> Payments ledger.
    const payment = payload.payment || { mode: 'sandbox', payer_id: null };
    const isTest = payment.mode === 'test';
    const historyNote = isTest
      ? `TEST MODE: simulated PayPal payment by ${payment.payer_id || 'test buyer'} (no real money).`
      : 'Payment captured and verified by PayPal.';
    if (!Array.isArray(items) || !items.length) throw Object.assign(new Error('Cart is empty.'), { status: 422 });
    if (!shipping?.full_name || !shipping?.country || !shipping?.line1 || !shipping?.city) throw Object.assign(new Error('Complete the shipping address.'), { status: 422 });
    if (!paypal_order_id || !paypal_capture_id || !checkout_session_id) throw Object.assign(new Error('Verified PayPal payment is required.'), { status: 422 });

    const subtotal = items.reduce((sum, item) => sum + Number(item.unit_price_usd) * Number(item.qty), 0);
    const shippingAmount = Number(shipping_usd);
    const total = Number((subtotal + shippingAmount).toFixed(2));
    const orderNumber = genOrderNumber();
    const conn = await db.getConnection();
    let orderId;

    try {
      await conn.beginTransaction();
      const [[session]] = await conn.query(
        'SELECT id, user_id, status, order_id, paypal_order_id, amount_usd FROM checkout_sessions WHERE id = ? FOR UPDATE',
        [checkout_session_id]
      );
      if (!session || Number(session.user_id) !== Number(userId)) throw Object.assign(new Error('Checkout session not found.'), { status: 404 });
      if (session.status === 'completed' && session.order_id) {
        await conn.commit();
        return this.findById(session.order_id);
      }
      if (!['created', 'capturing'].includes(session.status)) throw Object.assign(new Error('Checkout session is not payable.'), { status: 409 });
      if (String(session.paypal_order_id) !== String(paypal_order_id)) throw Object.assign(new Error('PayPal order does not match the checkout session.'), { status: 409 });
      if (Number(session.amount_usd).toFixed(2) !== total.toFixed(2)) throw Object.assign(new Error('Checkout total does not match the verified payment.'), { status: 409 });

      // Lock every product row and aggregate quantities to avoid unsigned
      // underflow and concurrent overselling, including multiple sizes per item.
      const quantityByProduct = new Map();
      for (const item of items) {
        const productId = Number(item.product_id);
        const qty = Number(item.qty);
        if (!Number.isSafeInteger(productId) || productId <= 0 || !Number.isSafeInteger(qty) || qty < 1) {
          throw Object.assign(new Error('Invalid cart item.'), { status: 422 });
        }
        quantityByProduct.set(productId, (quantityByProduct.get(productId) || 0) + qty);
      }

      const lockedProducts = new Map();
      for (const [productId, qty] of [...quantityByProduct.entries()].sort((a, b) => a[0] - b[0])) {
        const [[product]] = await conn.query(
          'SELECT id, name, price_usd, stock_qty, stock_status, is_active FROM products WHERE id = ? FOR UPDATE',
          [productId]
        );
        if (!product || !product.is_active || product.stock_status !== 'in-stock') {
          throw Object.assign(new Error('A product in your cart is no longer available.'), { status: 409 });
        }
        if (Number(product.stock_qty) < qty) {
          throw Object.assign(new Error(`Insufficient stock for ${product.name}. Available quantity: ${product.stock_qty}.`), { status: 409 });
        }
        lockedProducts.set(productId, product);
      }

      const [insert] = await conn.query(
        `INSERT INTO orders
          (order_number, user_id, subtotal_usd, shipping_usd, total_usd, currency,
           status, shipping_name, shipping_phone, shipping_line1, shipping_city, shipping_country,
           payment_method, payment_status, paypal_order_id, paypal_capture_id, estimated_delivery, notes)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, 'paypal', 'paid', ?, ?, DATE_ADD(CURDATE(), INTERVAL 10 DAY), ?)`,
        [orderNumber, userId, subtotal, shippingAmount, total, currency,
          shipping.full_name, shipping.phone || null, shipping.line1,
          shipping.city, shipping.country, paypal_order_id, paypal_capture_id,
          isTest ? historyNote : null]
      );
      orderId = insert.insertId;

      for (const item of items) {
        const product = lockedProducts.get(Number(item.product_id));
        const price = Number(item.unit_price_usd);
        if (!Number.isFinite(price) || price < 0) throw Object.assign(new Error('Invalid product price in checkout snapshot.'), { status: 422 });
        await conn.query(
          `INSERT INTO order_items (order_id, product_id, product_name, product_image, size, qty, unit_price_usd)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [orderId, product.id, item.name || product.name, item.image || null, item.size || null, Number(item.qty), price]
        );
      }

      for (const [productId, qty] of [...quantityByProduct.entries()].sort((a, b) => a[0] - b[0])) {
        const [update] = await conn.query(
          `UPDATE products
              SET stock_qty = stock_qty - ?,
                  total_sold = total_sold + ?,
                  stock_status = CASE WHEN stock_qty = 0 THEN 'sold-out' ELSE stock_status END
            WHERE id = ? AND is_active = 1 AND stock_status = 'in-stock' AND stock_qty >= ?`,
          [qty, qty, productId, qty]
        );
        if (update.affectedRows !== 1) throw Object.assign(new Error('Stock changed during checkout. Please contact support.'), { status: 409 });
      }

      await conn.query(
        `INSERT INTO order_status_history (order_id, status, note)
         VALUES (?, 'pending', ?)`, [orderId, historyNote]
      );

      // Merchant ledger: the payment appears in Admin Studio -> Payments.
      await conn.query(
        `INSERT INTO payment_transactions (order_id, user_id, provider, mode, payer_id, transaction_id, amount_usd, currency, status)
         VALUES (?, ?, 'paypal', ?, ?, ?, ?, ?, 'completed')`,
        [orderId, userId, payment.mode, payment.payer_id || null, paypal_capture_id, total, currency]
      );

      // Remove only the cart rows captured in this checkout snapshot. If the
      // customer changed a cart quantity in another tab, leave that row intact.
      for (const item of items) {
        if (!Number.isSafeInteger(Number(item.cart_item_id))) continue;
        await conn.query(
          'DELETE FROM cart_items WHERE id = ? AND user_id = ? AND product_id = ? AND qty = ?',
          [Number(item.cart_item_id), userId, Number(item.product_id), Number(item.qty)]
        );
      }

      await conn.query(
        `UPDATE checkout_sessions SET status = 'completed', order_id = ?, paypal_capture_id = ?
          WHERE id = ? AND user_id = ?`,
        [orderId, paypal_capture_id, checkout_session_id, userId]
      );
      const [staff]=await conn.query(`SELECT id,role FROM users WHERE role='admin' AND is_active=1 UNION SELECT DISTINCT u.id,u.role FROM users u JOIN vendors v ON v.user_id=u.id JOIN products p ON p.vendor_id=v.id JOIN order_items oi ON oi.product_id=p.id WHERE oi.order_id=? AND u.is_active=1`,[orderId]);
      for(const person of staff)await alert(person.id,'New '+(isTest?'test ':'')+'order '+orderNumber,'A paid order containing store products was received.',person.role==='admin'?'/admin/dashboard':'/vendor/dashboard',conn,'order');
      await alert(userId,'Order '+orderNumber+' confirmed',isTest?'Test order placed; no money moved.':'Your payment is confirmed.','/track-order/'+orderNumber,conn,'order');
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally { conn.release(); }

    return {
      id: orderId, order_number: orderNumber, user_id: userId,
      subtotal_usd: subtotal, shipping_usd: shippingAmount, total_usd: total, currency,
      status: 'pending', payment_method: 'paypal', payment_status: 'paid',
      paypal_order_id, paypal_capture_id,
      shipping_name: shipping.full_name, shipping_phone: shipping.phone,
      shipping_line1: shipping.line1, shipping_city: shipping.city, shipping_country: shipping.country,
      created_at: new Date(),
      items: items.map(item => ({ product_id: Number(item.product_id), product_name: item.name, product_image: item.image || null, size: item.size || null, qty: Number(item.qty), unit_price_usd: Number(item.unit_price_usd) })),
      notes: isTest ? historyNote : null, payment_mode: payment.mode, payer_id: payment.payer_id || null,
      history: [{ status: 'pending', note: historyNote, created_at: new Date() }],
    };
  },

  async findById(id) {
    const [[order]] = await db.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
    if (!order) return null;
    const [items] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [id]);
    const [history] = await db.query('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC', [id]);
    return { ...order, items, history };
  },

  async findByNumber(orderNumber) {
    const [[order]] = await db.query('SELECT * FROM orders WHERE order_number = ? LIMIT 1', [orderNumber]);
    return order ? this.findById(order.id) : null;
  },

  async listForUser(userId) {
    const [rows] = await db.query('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [userId]);
    return rows;
  },

  async listAll(filters={}) {
    const {validDate}=require('../utils/reportRange');
    const where=[],args=[];
    const from=filters.from,to=filters.to;
    if((from&&!validDate(from))||(to&&!validDate(to))||(from&&to&&from>to))throw Object.assign(new Error('Invalid order date range'),{status:422});
    if(from){where.push('o.created_at>=?');args.push(from)}
    if(to){where.push('o.created_at<DATE_ADD(?,INTERVAL 1 DAY)');args.push(to)}
    if(filters.status&&filters.status!=='all'){where.push('o.status=?');args.push(filters.status)}
    if(filters.payment&&filters.payment!=='all'){where.push('o.payment_status=?');args.push(filters.payment)}
    if(filters.q){const q='%'+String(filters.q).slice(0,150)+'%';where.push('(o.order_number LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR o.tracking_number LIKE ? OR o.tracking_carrier LIKE ?)');args.push(q,q,q,q,q)}
    const [rows] = await db.query(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
         FROM orders o JOIN users u ON u.id = o.user_id
         ${where.length?'WHERE '+where.join(' AND '):''}
        ORDER BY o.created_at DESC,o.id DESC LIMIT 500`,args
    );
    return rows;
  },

  async setStatus(id,status,note,extra={}){
    const allowed=['pending','processing','ready','shipped','delivered','cancelled'];
    if(!allowed.includes(status))throw Object.assign(new Error('Unsupported order status.'),{status:422});
    const conn=await db.getConnection();try{await conn.beginTransaction();
      const [[o]]=await conn.query('SELECT * FROM orders WHERE id=? FOR UPDATE',[id]);
      if(!o)throw Object.assign(new Error('Order not found.'),{status:404});
      if(status==='cancelled'&&o.payment_status==='paid')throw Object.assign(new Error('Paid orders need refund review before cancellation.'),{status:409});
      if(['cancelled','refunded'].includes(o.status)&&status!==o.status)throw Object.assign(new Error('Closed order.'),{status:409});
      const tracking=extra.tracking_number===undefined?o.tracking_number:String(extra.tracking_number||'').trim().slice(0,64)||null;
      const carrier=extra.tracking_carrier===undefined?o.tracking_carrier:String(extra.tracking_carrier||'').trim().slice(0,64)||null;
      const changed=status!==o.status||tracking!==o.tracking_number||carrier!==o.tracking_carrier;
      if(changed){
        await conn.query('UPDATE orders SET status=?,tracking_number=?,tracking_carrier=? WHERE id=?',[status,tracking,carrier,id]);
        await conn.query('INSERT INTO order_status_history(order_id,status,note) VALUES (?,?,?)',[id,status,String(note||STATUS_COPY[status]||'Tracking updated').slice(0,255)]);
        await alert(o.user_id,'Order '+o.order_number+' — '+status,(STATUS_COPY[status]||'Order updated')+(tracking?' Tracking ID: '+tracking:''),'/track-order/'+o.order_number,conn,status==='shipped'?'shipping':'order');
        const [staff]=await conn.query(`SELECT id,role FROM users WHERE role='admin' AND is_active=1 UNION SELECT DISTINCT u.id,u.role FROM users u JOIN vendors v ON v.user_id=u.id JOIN products p ON p.vendor_id=v.id JOIN order_items oi ON oi.product_id=p.id WHERE oi.order_id=? AND u.is_active=1`,[id]);
        for(const person of staff)await alert(person.id,'Order '+o.order_number+' updated','Status: '+status+(tracking?' · Tracking ID: '+tracking:''),person.role==='admin'?'/admin/dashboard':'/vendor/dashboard',conn,'order');
      }
      await conn.commit();
    }catch(e){await conn.rollback();throw e}finally{conn.release()}
    return this.findById(id);
  },
};
module.exports=Order;
