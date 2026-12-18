/** Server-authoritative PayPal Checkout with session binding and capture verification. */
const crypto = require('crypto');
const db = require('../config/db');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Notification = require('../models/Notification');
const { client, sdk, isConfigured, refundCapture, mode: paypalMode, testModeEnabled } = require('../config/paypal');

const SHIPPING_USD = 15;
const roundMoney = (value) => Number(Number(value).toFixed(2));
const parseJson = (value) => typeof value === 'string' ? JSON.parse(value) : value;

function validateShipping(shipping) {
  const required = ['full_name', 'phone', 'line1', 'city', 'country'];
  for (const field of required) {
    if (!String(shipping?.[field] || '').trim()) {
      throw Object.assign(new Error(`Please enter your ${field.replace('_', ' ')}.`), { status: 422 });
    }
  }
  return Object.fromEntries(required.map(field => [field, String(shipping[field]).trim()]));
}

function getPurchaseUnit(order) {
  return order?.purchase_units?.find(unit => unit.invoice_id) || order?.purchase_units?.[0];
}

/** Validate the signed-in customer's cart on the server and price it in USD. */
async function prepareCheckout(userId, shippingInput) {
  const shipping = validateShipping(shippingInput);
  const cart = await Cart.list(userId);
  if (!cart.items.length) throw Object.assign(new Error('Your shopping cart is empty.'), { status: 422 });

  const items = cart.items.map(item => {
    if (item.stock_status !== 'in-stock' || !item.is_active || Number(item.stock_qty) < Number(item.qty)) {
      throw Object.assign(new Error(`${item.name} is no longer available in the requested quantity.`), { status: 409 });
    }
    return {
      cart_item_id: Number(item.id),
      product_id: Number(item.product_id),
      name: item.name,
      image: item.primary_image,
      size: item.size,
      qty: Number(item.qty),
      unit_price_usd: Number(item.price_usd),
    };
  });

  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.unit_price_usd * item.qty, 0));
  const shippingUsd = SHIPPING_USD;
  const total = roundMoney(subtotal + shippingUsd);
  const invoiceId = `RW-${crypto.randomUUID()}`;
  return { shipping, items, subtotal, shippingUsd, total, invoiceId };
}

/** Public: tells the checkout page which payment options are available. */
exports.config = (_req, res) => {
  res.json({
    paypal_configured: isConfigured(),
    paypal_mode: paypalMode(),
    test_mode: testModeEnabled(),
    test_buyer: 'test-buyer@example.com',
    shipping_usd: SHIPPING_USD,
  });
};

exports.createOrder = async (req, res, next) => {
  let sessionId = null;
  try {
    if (!isConfigured()) return next({ status: 503, message: 'PayPal is not configured. Add Sandbox credentials to backend/.env and the matching Client ID to frontend/.env.' });

    const { shipping, items, subtotal, shippingUsd, total, invoiceId } = await prepareCheckout(req.user.id, req.body?.shipping);

    const [insert] = await db.query(
      `INSERT INTO checkout_sessions
        (user_id, invoice_id, amount_usd, currency, cart_snapshot, shipping_snapshot, status, expires_at)
       VALUES (?, ?, ?, 'USD', CAST(? AS JSON), CAST(? AS JSON), 'creating', DATE_ADD(NOW(), INTERVAL 30 MINUTE))`,
      [req.user.id, invoiceId, total, JSON.stringify(items), JSON.stringify(shipping)]
    );
    sessionId = insert.insertId;

    const request = new sdk.orders.OrdersCreateRequest();
    request.prefer('return=representation');
    request.requestBody({
      intent: 'CAPTURE',
      purchase_units: [{
        reference_id: `checkout-${sessionId}`,
        invoice_id: invoiceId,
        custom_id: String(req.user.id),
        description: 'Riwaayat fashion order',
        amount: {
          currency_code: 'USD',
          value: total.toFixed(2),
          breakdown: {
            item_total: { currency_code: 'USD', value: subtotal.toFixed(2) },
            shipping: { currency_code: 'USD', value: shippingUsd.toFixed(2) },
          },
        },
        items: items.map(item => ({
          name: String(item.name).slice(0, 127),
          quantity: String(item.qty),
          unit_amount: { currency_code: 'USD', value: item.unit_price_usd.toFixed(2) },
          sku: String(item.product_id),
        })),
      }],
      application_context: { shipping_preference: 'NO_SHIPPING' },
    });

    const response = await client().execute(request);
    await db.query(
      `UPDATE checkout_sessions SET paypal_order_id = ?, status = 'created' WHERE id = ?`,
      [response.result.id, sessionId]
    );
    res.status(201).json({ id: response.result.id, status: response.result.status, amount: total, currency: 'USD' });
  } catch (error) {
    if (sessionId) {
      try { await db.query("UPDATE checkout_sessions SET status = 'failed' WHERE id = ?", [sessionId]); } catch { /* preserve original error */ }
    }
    next({ status: error.status || 502, message: error.status ? error.message : `PayPal could not create the order: ${error.message}` });
  }
};

exports.captureOrder = async (req, res, next) => {
  try {
    if (!isConfigured()) return next({ status: 503, message: 'PayPal is not configured.' });
    const orderID = String(req.params.orderID || '');
    const [[session]] = await db.query(
      `SELECT *, (expires_at < NOW()) AS is_expired FROM checkout_sessions
        WHERE paypal_order_id = ? AND user_id = ? LIMIT 1`, [orderID, req.user.id]
    );
    if (!session) return next({ status: 404, message: 'PayPal checkout session not found for this account.' });

    if (session.status === 'completed' && session.order_id) {
      const order = await Order.findById(session.order_id);
      return res.json({ ok: true, status: 'COMPLETED', order });
    }
    if (Number(session.is_expired) === 1) { // compared inside MySQL: immune to time-zone differences
      await db.query("UPDATE checkout_sessions SET status = 'expired' WHERE id = ?", [session.id]);
      return next({ status: 410, message: 'This checkout session has expired. Please start checkout again.' });
    }
    if (!['created', 'capturing'].includes(session.status)) return next({ status: 409, message: 'This checkout session cannot be captured.' });

    const getRequest = new sdk.orders.OrdersGetRequest(orderID);
    const orderResponse = await client().execute(getRequest);
    const paypalOrder = orderResponse.result;
    const purchaseUnit = getPurchaseUnit(paypalOrder);
    const expectedAmount = Number(session.amount_usd).toFixed(2);
    if (paypalOrder.id !== orderID || !purchaseUnit ||
        purchaseUnit.invoice_id !== session.invoice_id ||
        purchaseUnit.custom_id !== String(req.user.id) ||
        purchaseUnit.amount?.currency_code !== 'USD' ||
        Number(purchaseUnit.amount?.value).toFixed(2) !== expectedAmount) {
      return next({ status: 409, message: 'PayPal order details do not match this checkout session.' });
    }

    let captureResponse = orderResponse;
    if (paypalOrder.status !== 'COMPLETED') {
      if (paypalOrder.status !== 'APPROVED') return next({ status: 409, message: `PayPal order is ${paypalOrder.status}, not approved.` });
      await db.query("UPDATE checkout_sessions SET status = 'capturing' WHERE id = ?", [session.id]);
      const captureRequest = new sdk.orders.OrdersCaptureRequest(orderID);
      captureRequest.requestBody({});
      captureResponse = await client().execute(captureRequest);
    }

    const capturedOrder = captureResponse.result;
    const capturedUnit = getPurchaseUnit(capturedOrder);
    const capture = capturedUnit?.payments?.captures?.find(item => item.status === 'COMPLETED');
    if (capturedOrder.status !== 'COMPLETED' || !capture?.id ||
        capture.amount?.currency_code !== 'USD' ||
        Number(capture.amount?.value).toFixed(2) !== expectedAmount) {
      return next({ status: 502, message: 'PayPal did not confirm a completed capture for the expected USD amount.' });
    }

    const items = parseJson(session.cart_snapshot);
    const shipping = parseJson(session.shipping_snapshot);
    let order;
    try {
      order = await Order.placePaid(req.user.id, {
        items, shipping,
        paypal_order_id: orderID,
        paypal_capture_id: capture.id,
        checkout_session_id: session.id,
        currency: 'USD',
        shipping_usd: SHIPPING_USD,
        payment: { mode: paypalMode() === 'live' ? 'live' : 'sandbox', payer_id: capturedOrder.payer?.email_address || capturedOrder.payer?.payer_id || null },
      });
    } catch (orderError) {
      // If the database committed the order but the response read failed, return
      // the existing order instead of issuing a refund for a completed purchase.
      try {
        const [[committed]] = await db.query('SELECT status, order_id FROM checkout_sessions WHERE id = ? LIMIT 1', [session.id]);
        if (committed?.status === 'completed' && committed.order_id) {
          const existingOrder = await Order.findById(committed.order_id);
          return res.json({ ok: true, status: 'COMPLETED', paypal_order_id: orderID, paypal_capture_id: capture.id, order: existingOrder });
        }
      } catch (lookupError) { console.error('[paypal] could not confirm local order state:', lookupError.message); }

      // A payment may have been captured just as stock changed. Attempt a full
      // refund and never create a paid local order when stock cannot be fulfilled.
      try {
        const refund = await refundCapture(capture.id);
        const refundComplete = refund.status === 'COMPLETED';
        await db.query("UPDATE checkout_sessions SET status = ? , paypal_capture_id = ? WHERE id = ?",
          [refundComplete ? 'failed' : 'refund_pending', capture.id, session.id]);
        await Notification.create({
          user_id: req.user.id, type: 'payment', title: 'Checkout could not be completed',
          body: refundComplete ? 'The payment was automatically refunded because stock changed during checkout.' : 'Your payment needs refund review. Please contact support.',
          link: '/account',
        });
      } catch (refundError) {
        await db.query("UPDATE checkout_sessions SET status = 'refund_pending', paypal_capture_id = ? WHERE id = ?", [capture.id, session.id]);
        console.error('[paypal] automatic refund failed:', refundError.message);
      }
      throw orderError;
    }

    res.json({ ok: true, status: 'COMPLETED', paypal_order_id: orderID, paypal_capture_id: capture.id, order });
  } catch (error) {
    next({ status: error.status || 502, message: error.status ? error.message : `PayPal capture failed: ${error.message}` });
  }
};

/* ------------------------------------------------------------------------
 * TEST MODE — simulated PayPal checkout for demonstrations and testing.
 * The customer "pays" with a dummy PayPal ID. PayPal is never contacted and no
 * money moves, but everything else is real: the cart is validated and priced on
 * the server, stock is reduced in a transaction, the paid order is created,
 * the payment is recorded in Admin Studio -> Payments and notifications are
 * sent. Disabled automatically in production and when PAYPAL_MODE=live.
 * ---------------------------------------------------------------------- */
const TEST_PAYER = /^[^\s@]{1,64}@[^\s@]{1,120}\.[a-z]{2,24}$/i;

exports.testCreateOrder = async (req, res, next) => {
  try {
    if (!testModeEnabled()) return next({ status: 403, message: 'Test payments are disabled on this server.' });
    if (req.user.role !== 'customer') return next({ status: 403, message: 'Please sign in with a customer account to check out.' });
    const { shipping, items, total, invoiceId } = await prepareCheckout(req.user.id, req.body?.shipping);
    const testOrderId = `TEST-${crypto.randomUUID()}`;
    await db.query(
      `INSERT INTO checkout_sessions
        (user_id, invoice_id, paypal_order_id, amount_usd, currency, cart_snapshot, shipping_snapshot, status, expires_at)
       VALUES (?, ?, ?, ?, 'USD', CAST(? AS JSON), CAST(? AS JSON), 'created', DATE_ADD(NOW(), INTERVAL 30 MINUTE))`,
      [req.user.id, invoiceId, testOrderId, total, JSON.stringify(items), JSON.stringify(shipping)]
    );
    res.status(201).json({ id: testOrderId, status: 'CREATED', amount: total, currency: 'USD', test_mode: true });
  } catch (error) { next(error); }
};

exports.testCaptureOrder = async (req, res, next) => {
  try {
    if (!testModeEnabled()) return next({ status: 403, message: 'Test payments are disabled on this server.' });
    const orderID = String(req.params.orderID || '');
    if (!orderID.startsWith('TEST-')) return next({ status: 400, message: 'Not a test checkout.' });
    const payerId = String(req.body?.payer_id || '').trim().toLowerCase();
    if (!TEST_PAYER.test(payerId) || payerId.length > 190) return next({ status: 422, message: 'Enter a dummy PayPal ID in email format, e.g. test-buyer@example.com.' });

    const [[session]] = await db.query(
      'SELECT *, (expires_at < NOW()) AS is_expired FROM checkout_sessions WHERE paypal_order_id = ? AND user_id = ? LIMIT 1', [orderID, req.user.id]
    );
    if (!session) return next({ status: 404, message: 'Test checkout not found for this account.' });
    if (session.status === 'completed' && session.order_id) {
      return res.json({ ok: true, status: 'COMPLETED', test_mode: true, order: await Order.findById(session.order_id) });
    }
    if (Number(session.is_expired) === 1) { // compared inside MySQL: immune to time-zone differences
      await db.query("UPDATE checkout_sessions SET status = 'expired' WHERE id = ?", [session.id]);
      return next({ status: 410, message: 'This checkout has expired. Please start again.' });
    }
    if (session.status !== 'created') return next({ status: 409, message: 'This test checkout can no longer be paid.' });

    const captureId = `TESTCAP-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    let order;
    try {
      order = await Order.placePaid(req.user.id, {
        items: parseJson(session.cart_snapshot),
        shipping: parseJson(session.shipping_snapshot),
        paypal_order_id: orderID,
        paypal_capture_id: captureId,
        checkout_session_id: session.id,
        currency: 'USD',
        shipping_usd: SHIPPING_USD,
        payment: { mode: 'test', payer_id: payerId },
      });
    } catch (orderError) {
      // No real money was taken, so nothing needs refunding.
      try { await db.query("UPDATE checkout_sessions SET status = 'failed' WHERE id = ? AND status <> 'completed'", [session.id]); } catch { /* keep original error */ }
      throw orderError;
    }
    res.json({ ok: true, status: 'COMPLETED', test_mode: true, paypal_order_id: orderID, paypal_capture_id: captureId, payer_id: payerId, order });
  } catch (error) { next(error); }
};
