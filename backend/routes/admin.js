const router = require('express').Router();
const c = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth, requireRole('admin'));
router.get('/dashboard', c.dashboard);
router.get('/users', c.allUsers);
router.get('/orders', c.allOrders);
router.get('/vendors', c.allVendors);
router.patch('/vendors/:id/verification', c.setVendorVerification);
router.get('/behavior', c.behavior);
router.get('/ai-insights', c.aiInsights);
router.get('/payments', c.payments);
router.get('/installments', c.installments);
router.get('/uat-survey', c.uatSurvey);

module.exports = router;
