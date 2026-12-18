const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));
router.post('/register', controller.registerValidation, controller.register);
router.post('/login', controller.loginValidation, controller.login);
router.get('/me', requireAuth, controller.me);
router.put('/me', requireAuth, controller.updateProfile);
router.post('/change-password', requireAuth, controller.changePassword);
module.exports = router;
