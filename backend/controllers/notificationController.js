const Notification = require('../models/Notification');

exports.list = async (req, res, next) => {
  try { res.json(await Notification.list(req.user.id)); } catch (e) { next(e); }
};

exports.unread = async (req, res, next) => {
  try { res.json({ unread: await Notification.unreadCount(req.user.id) }); } catch (e) { next(e); }
};

exports.markRead = async (req, res, next) => {
  try { await Notification.markRead(req.user.id, req.params.id); res.json({ ok: true }); }
  catch (e) { next(e); }
};

exports.markAllRead = async (req, res, next) => {
  try { await Notification.markAllRead(req.user.id); res.json({ ok: true }); }
  catch (e) { next(e); }
};
