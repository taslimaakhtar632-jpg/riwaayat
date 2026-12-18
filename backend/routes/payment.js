const router = require('express').Router();
const c = require('../controllers/paymentController');
const { requireAuth } = require('../middleware/auth');

// Public: which payment options the checkout page should show.
router.get('/config', c.config);

router.use(requireAuth);
// Real PayPal Checkout (Sandbox or Live credentials in backend/.env)
router.post('/paypal/create-order', c.createOrder);
router.post('/paypal/capture/:orderID', c.captureOrder);
// Simulated PayPal test checkout (dummy PayPal ID, no real money)
router.post('/test/create-order', c.testCreateOrder);
router.post('/test/capture/:orderID', c.testCaptureOrder);

module.exports = router;
