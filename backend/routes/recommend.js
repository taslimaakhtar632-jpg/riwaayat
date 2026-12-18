const router = require('express').Router();
const c = require('../controllers/recommendController');

// Public / soft-auth: recommendations become personal when a token is sent.
router.get('/for-me', c.forMe);            // personalised picks (guests: ?recent=1,2,3)
router.get('/suggest', c.suggest);         // smart search-as-you-type
router.get('/similar/:id', c.similar);     // "You may also like"
router.get('/also-viewed/:id', c.alsoViewed); // "Shoppers also viewed"
router.get('/cart', c.forCart);            // "Complete the look"
router.post('/track-view/:id', c.trackView);

module.exports = router;
