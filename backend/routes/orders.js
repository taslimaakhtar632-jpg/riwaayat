const router = require('express').Router();
const c = require('../controllers/orderController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.get('/track/:orderNumber', requireAuth, c.track);

router.use(requireAuth);
router.post('/', c.placeOrder);
router.get('/', c.myOrders);
router.get('/:id', c.getOne);

router.put('/:id/status', requireRole('admin', 'vendor'), c.updateStatus);

module.exports = router;
