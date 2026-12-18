const router = require('express').Router();
const controller = require('../controllers/preOrderController');
const { requireAuth, requireRole } = require('../middleware/auth');

// Customer
router.post('/', requireAuth, controller.create);
router.get('/mine', requireAuth, controller.mine);
router.post('/:id/cancel', requireAuth, requireRole('customer'), controller.cancelMine);

// Admin (all pre-orders) and vendor (pre-orders for their own products)
router.get('/', requireAuth, requireRole('admin', 'vendor'), controller.list);
router.patch('/:id', requireAuth, requireRole('admin', 'vendor'), controller.update);

module.exports = router;
