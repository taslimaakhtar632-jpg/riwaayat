const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/uatSurveyController');

const surveyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many survey submissions from this network. Please try again later.' },
});

router.post('/', surveyLimiter, controller.submit);

module.exports = router;
