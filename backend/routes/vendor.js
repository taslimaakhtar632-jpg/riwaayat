const router = require('express').Router();
const c = require('../controllers/vendorController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth, requireRole('vendor'));
router.get('/products', c.myProducts);
router.get('/orders', c.myOrders);
router.get('/stats', c.stats);

module.exports = router;
