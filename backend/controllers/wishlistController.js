const Wishlist = require('../models/Wishlist');

exports.get = async (req, res, next) => {
  try { res.json(await Wishlist.list(req.user.id)); } catch (e) { next(e); }
};

exports.add = async (req, res, next) => {
  try {
    const { product_id } = req.body;
    if (!product_id) return next({ status: 422, message: 'product_id required' });
    res.json(await Wishlist.add(req.user.id, product_id));
  } catch (e) { next(e); }
};

exports.remove = async (req, res, next) => {
  try {
    res.json(await Wishlist.remove(req.user.id, req.params.productId));
  } catch (e) { next(e); }
};
