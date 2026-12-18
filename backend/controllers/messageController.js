const Message = require('../models/Message');
const db = require('../config/db');

exports.listConversations = async (req, res, next) => {
  try {
    const conversations = await Message.listForUser(req.user.id, req.user.role);
    res.json({ conversations });
  } catch (e) { next(e); }
};

// Customer starts/opens a conversation with a vendor (optionally about a product).
exports.start = async (req, res, next) => {
  try {
    if (req.user.role !== 'customer') return next({ status: 403, message: 'Only customer accounts can start a vendor conversation.' });
    let { vendor_id, product_id, subject, body } = req.body;

    // If a product_id is given, derive the vendor from it.
    if (product_id) {
      const [[p]] = await db.query('SELECT vendor_id, name FROM products WHERE id = ?', [product_id]);
      if (!p) return next({ status: 404, message: 'Product not found' });
      if(vendor_id && Number(vendor_id)!==Number(p.vendor_id)) return next({status:422,message:'Product vendor mismatch.'});
      vendor_id = p.vendor_id;
      if (!subject) subject = p.name;
    }
    if (!vendor_id) return next({ status: 422, message: 'vendor_id or product_id required' });

    const conv = await Message.findOrCreateConversation({
      customer_id: req.user.id, vendor_id, product_id: product_id || null, subject,
    });

    if (body) {
      await Message.send(conv.id, { sender_id: req.user.id, sender_role: 'customer', body });
    }
    res.status(201).json({ conversation: conv });
  } catch (e) { next(e); }
};

exports.getMessages = async (req, res, next) => {
  try {
    const conv = await Message.getConversation(req.params.id);
    if (!(await Message.canAccess(conv, req.user.id, req.user.role))) {
      return next({ status: 403, message: 'Forbidden' });
    }
    const messages = await Message.listMessages(conv.id);
    await Message.markRead(conv.id, req.user.role === 'customer' ? 'customer' : 'vendor');
    res.json({ conversation: conv, messages });
  } catch (e) { next(e); }
};

exports.send = async (req, res, next) => {
  try {
    const conv = await Message.getConversation(req.params.id);
    if (!(await Message.canAccess(conv, req.user.id, req.user.role))) {
      return next({ status: 403, message: 'Forbidden' });
    }
    const { body } = req.body;
    if (typeof body !== 'string' || !body.trim() || body.length>4000) return next({ status: 422, message: 'Message body required' });
    const sender_role = req.user.role === 'admin' ? 'admin' : (Number(req.user.id) === Number(conv.customer_id) ? 'customer' : 'vendor');
    const message = await Message.send(conv.id, { sender_id: req.user.id, sender_role, body: body.trim() });
    res.status(201).json({ message });
  } catch (e) { next(e); }
};
