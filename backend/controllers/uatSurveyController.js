const UatSurvey = require('../models/UatSurvey');
const { validateSubmission } = require('../utils/uatSurveyValidation');

exports.submit = async (req, res, next) => {
  try {
    const validation = validateSubmission(req.body || {});
    if (validation.error) return next({ status: 422, message: validation.error });

    const responseId = await UatSurvey.create(validation.data);
    res.status(201).json({
      message: 'Thank you. Your anonymous UAT response has been recorded.',
      responseId,
    });
  } catch (error) { next(error); }
};

exports.list = async (_req, res, next) => {
  try {
    const [responses, total] = await Promise.all([UatSurvey.listRecent(500), UatSurvey.count()]);
    res.json({ total, responses });
  } catch (error) { next(error); }
};
