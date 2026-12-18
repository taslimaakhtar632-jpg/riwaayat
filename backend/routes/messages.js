const router = require('express').Router();
const c = require('../controllers/messageController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);
router.get('/', c.listConversations);
router.post('/start', c.start);
router.get('/:id', c.getMessages);
router.post('/:id', c.send);

module.exports = router;
