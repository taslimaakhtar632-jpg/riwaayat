/** Registration and login using either an email address or a phone number. */
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken } = require('../middleware/auth');

const normalisePhone = (value) => String(value || '').replace(/[\s().-]/g, '');
const fail = (status, message) => Object.assign(new Error(message), { status });

exports.registerValidation = (_req, _res, next) => next();
exports.loginValidation = (_req, _res, next) => next();

exports.register = async (req, res, next) => {
  try {
    const full_name = String(req.body?.full_name || '').trim();
    const emailRaw = String(req.body?.email || '').trim().toLowerCase();
    const phoneRaw = normalisePhone(req.body?.phone);
    const password = String(req.body?.password || '');
    const email = emailRaw || null;
    const phone = phoneRaw || null;

    if (full_name.length < 2) throw fail(422, 'Enter your full name.');
    if (!email && !phone) throw fail(422, 'Enter an email address or phone number.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(422, 'Enter a valid email address.');
    if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) throw fail(422, 'Enter a valid phone number including country code.');
    if (password.length < 8) throw fail(422, 'Password must be at least 8 characters.');

    if (email && await User.findByEmailWithHash(email)) throw fail(409, 'Email already registered.');
    if (phone && await User.findByPhoneWithHash(phone)) throw fail(409, 'Phone number already registered.');

    const password_hash = await bcrypt.hash(password, 12);
    // Public registration always creates a customer. Vendor/admin accounts must
    // be provisioned by an administrator, never selected in the public form.
    const user = await User.create({
      email, phone, password_hash, full_name,
      role: 'customer',
      country: String(req.body?.country || '').trim() || null,
      city: String(req.body?.city || '').trim() || null,
    });
    const token = signToken(user);
    res.status(201).json({ user, token });
  } catch (error) { next(error); }
};

exports.login = async (req, res, next) => {
  try {
    const identifier = String(req.body?.identifier || req.body?.email || req.body?.phone || '').trim();
    const password = String(req.body?.password || '');
    if (!identifier || !password) throw fail(422, 'Enter your email or phone number and password.');

    const normalised = identifier.includes('@') ? identifier.toLowerCase() : normalisePhone(identifier);
    const userRow = await User.findByIdentifierWithHash(normalised);
    if (!userRow || !userRow.is_active) throw fail(401, 'Invalid credentials.');

    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) throw fail(401, 'Invalid credentials.');

    const { password_hash, ...user } = userRow;
    const token = signToken(user);
    res.json({ user, token });
  } catch (error) { next(error); }
};

exports.me = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) throw fail(404, 'User not found.');
    res.json({ user });
  } catch (error) { next(error); }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const phone = req.body?.phone ? normalisePhone(req.body.phone) : null;
    if (phone && !/^\+?[0-9]{7,15}$/.test(phone)) throw fail(422, 'Enter a valid phone number including country code.');
    if (phone) {
      const existing = await User.findByPhoneWithHash(phone);
      if (existing && Number(existing.id) !== Number(req.user.id)) throw fail(409, 'Phone number already registered.');
    }
    const user = await User.updateProfile(req.user.id, {
      full_name: req.body?.full_name,
      phone,
      country: req.body?.country,
      city: req.body?.city,
      preferred_currency: req.body?.preferred_currency,
    });
    res.json({ user });
  } catch (error) { next(error); }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body || {};
    if (!new_password || new_password.length < 8) throw fail(422, 'New password must be at least 8 characters.');
    const [rows] = await require('../config/db').query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const currentUser = rows[0];
    if (!currentUser) throw fail(404, 'User not found.');
    if (!await bcrypt.compare(current_password || '', currentUser.password_hash)) throw fail(401, 'Current password incorrect.');
    const new_hash = await bcrypt.hash(new_password, 12);
    await User.updatePassword(req.user.id, new_hash);
    res.json({ ok: true });
  } catch (error) { next(error); }
};
