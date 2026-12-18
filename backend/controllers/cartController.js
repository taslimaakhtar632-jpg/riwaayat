const Cart = require('../models/Cart');

exports.get = async (req, res, next) => {
  try { res.json(await Cart.list(req.user.id)); } catch (e) { next(e); }
};

exports.add = async (req, res, next) => {
  try {
    const { product_id, qty, size } = req.body;
    if (!product_id) return next({ status: 422, message: 'product_id required' });
    res.json(await Cart.add(req.user.id, { product_id, qty: qty || 1, size }));
  } catch (e) { next(e); }
};

exports.update = async (req, res, next) => {
  try {
    const { qty } = req.body;
    res.json(await Cart.setQty(req.user.id, req.params.id, Number(qty) || 0));
  } catch (e) { next(e); }
};

exports.remove = async (req, res, next) => {
  try {
    res.json(await Cart.remove(req.user.id, req.params.id));
  } catch (e) { next(e); }
};

exports.clear = async (req, res, next) => {
  try {
    await Cart.clear(req.user.id);
    res.json({ items: [], subtotal: 0 });
  } catch (e) { next(e); }
};
