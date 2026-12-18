/**
 * Riwaayat backend entry point.
 * Express + REST API. Uses MVC: routes/ -> controllers/ -> models/.
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');

const errorHandler = require('./middleware/errorHandler');
const db = require('./config/db');
const ensureSchema = require('./utils/ensureSchema');

// Routes
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const wishlistRoutes = require('./routes/wishlist');
const orderRoutes = require('./routes/orders');
const preOrderRoutes = require('./routes/preOrders');
const paymentRoutes = require('./routes/payment');
const vendorRoutes = require('./routes/vendor');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notifications');
const messageRoutes = require('./routes/messages');
const recommendRoutes = require('./routes/recommend');
const currencyRoutes = require('./routes/currency');
const uatSurveyRoutes = require('./routes/uatSurvey');

const app = express();

// ---- Global middleware ----
app.use(helmet({
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'self'"],
      scriptSrc: ["'self'", 'https://www.paypal.com', 'https://www.paypalobjects.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'", 'https:', 'data:'],
      connectSrc: ["'self'", 'http://localhost:5173', 'http://localhost:5174', 'https://api-m.sandbox.paypal.com', 'https://api-m.paypal.com', 'https://www.paypal.com'],
      frameSrc: ["'self'", 'https://www.paypal.com', 'https://www.sandbox.paypal.com'],
      formAction: ["'self'", 'https://www.paypal.com', 'https://www.sandbox.paypal.com'],
    },
  },
}));
app.use(cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map(origin => origin.trim()),
  credentials: true,
}));
app.use(express.json({ limit: '8mb' }));
// Product images uploaded from the admin catalogue are served from this folder.
app.use('/uploads', (req, res, next) => {
  // The storefront (5173) loads product images from the API server (4000).
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(__dirname, 'uploads'), { maxAge: '7d' }));
app.use(morgan('dev'));
app.use('/api/', rateLimit({ windowMs: 60_000, max: 200 }));

// ---- Health ----
app.get('/api/health', async (_req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ ok: true, database: 'connected', name: 'Riwaayat API', time: new Date().toISOString() });
  } catch (error) {
    res.status(503).json({ ok: false, database: 'unavailable', name: 'Riwaayat API', error: 'Database connection unavailable.' });
  }
});

// ---- REST endpoints ----
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/pre-orders', preOrderRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/direct-messages', require('./routes/directMessages'));
app.use('/api/preferences', require('./routes/preferences'));
app.use('/api/summary', require('./routes/summary'));
app.use('/api/installments', require('./routes/installments'));
const emailAlerts = require('./utils/emailAlerts');
setInterval(emailAlerts.deliver, 60000).unref();
app.use('/api/recommend', recommendRoutes);
app.use('/api/currency', currencyRoutes);
app.use('/api/uat-survey', uatSurveyRoutes);

// ---- 404 + error handler ----
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 4000;
ensureSchema().finally(() => {
  app.listen(PORT, () => {
    console.log(`Riwaayat API running on http://localhost:${PORT}`);
  });
});
