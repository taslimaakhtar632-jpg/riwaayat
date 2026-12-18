/** JWT authentication and role-based access control. */
const jwt = require('jsonwebtoken');

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
  return secret;
}

function getToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

async function requireAuth(req, _res, next) {
  const token = getToken(req);
  if (!token) return next({ status: 401, message: 'Authentication required.' });
  try {
    const payload = jwt.verify(token, jwtSecret(), { issuer: 'riwaayat-api', audience: 'riwaayat-web' });
    const [[account]] = await require('../config/db').query('SELECT id,role,is_active FROM users WHERE id=?',[payload.sub]);
    if (!account?.is_active) return next({status:401,message:'Account inactive or unavailable.'});
    req.user = { id: account.id, role: account.role };
    next();
  } catch (error) {
    if (error.code && !['ERR_JWT_EXPIRED'].includes(error.code)) return next({status:503,message:'Database or authentication service unavailable.'});
    next({ status: 401, message: error.message.includes('JWT_SECRET') ? error.message : 'Invalid or expired token.' });
  }
}

function requireRole(...roles) {
  return function (req, _res, next) {
    if (!req.user) return next({ status: 401, message: 'Authentication required.' });
    if (!roles.includes(req.user.role)) return next({ status: 403, message: 'Forbidden — insufficient role.' });
    next();
  };
}

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, jwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    issuer: 'riwaayat-api',
    audience: 'riwaayat-web',
  });
}

module.exports = { requireAuth, requireRole, signToken };
