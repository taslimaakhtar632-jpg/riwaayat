const router = require('express').Router();
const c = require('../controllers/productController');
const { requireAuth, requireRole } = require('../middleware/auth');

// Admin product image upload must be declared before the parameterised routes.
router.post('/upload-image', requireAuth, requireRole('admin', 'vendor'), c.uploadImage);

router.get('/review-list', requireAuth, requireRole('admin'), c.reviewList);
router.patch('/:id/review',requireAuth,requireRole('admin'),c.review);
router.get('/', c.list);
router.get('/featured', c.featured);
router.get('/:id', c.getOne);

router.post('/', requireAuth, requireRole('vendor', 'admin'), c.create);
router.put('/:id', requireAuth, requireRole('vendor', 'admin'), c.update);
// Permanent deletion is administrator-only. The ordinary DELETE route below
// remains a reversible archive operation for vendor/admin users.
router.delete('/:id/permanent', requireAuth, requireRole('admin'), c.deletePermanently);
router.delete('/:id', requireAuth, requireRole('vendor', 'admin'), c.remove);

module.exports = router;
