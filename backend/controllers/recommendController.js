const jwt = require('jsonwebtoken');
const Recommend = require('../models/Recommend');

// Soft auth: read user id from token if present, but don't require it.
function optionalUser(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) return null;
    const p = jwt.verify(h.slice(7), process.env.JWT_SECRET, { issuer: 'riwaayat-api', audience: 'riwaayat-web' });
    return { id: p.sub, role: p.role };
  } catch { return null; }
}

function parseIds(value) {
  return String(value || '').split(',').map(Number).filter(n => Number.isSafeInteger(n) && n > 0).slice(0, 12);
}

exports.forMe = async (req, res, next) => {
  try {
    const user = optionalUser(req);
    const customerId = user?.role === 'customer' ? user.id : null;
    const { items, personalized } = await Recommend.forUser(customerId, {
      limit: Number(req.query.limit) || 8,
      recentIds: parseIds(req.query.recent),
    });
    res.json({ items, personalized });
  } catch (e) { next(e); }
};

exports.similar = async (req, res, next) => {
  try { res.json({ items: await Recommend.similar(req.params.id, { limit: Number(req.query.limit) || 4 }) }); }
  catch (e) { next(e); }
};

exports.alsoViewed = async (req, res, next) => {
  try { res.json({ items: await Recommend.alsoViewed(req.params.id, { limit: Number(req.query.limit) || 4 }) }); }
  catch (e) { next(e); }
};

exports.forCart = async (req, res, next) => {
  try {
    const user = optionalUser(req);
    res.json({ items: await Recommend.forCart(user?.id || null, { limit: Number(req.query.limit) || 4 }) });
  } catch (e) { next(e); }
};

exports.suggest = async (req, res, next) => {
  try { res.json(await Recommend.suggest(req.query.q || '', { limit: Number(req.query.limit) || 6 })); }
  catch (e) { next(e); }
};

exports.trackView = async (req, res, next) => {
  try {
    const user = optionalUser(req);
    await Recommend.trackView(req.params.id, user?.id || null);
    res.json({ ok: true });
  } catch (e) { next(e); }
};
