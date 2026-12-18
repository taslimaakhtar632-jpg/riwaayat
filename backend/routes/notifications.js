const router = require('express').Router();
const c = require('../controllers/notificationController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);
router.get('/', c.list);
router.get('/unread-count', c.unread);
router.post('/:id/read', c.markRead);
router.post('/read-all', c.markAllRead);

module.exports = router;
