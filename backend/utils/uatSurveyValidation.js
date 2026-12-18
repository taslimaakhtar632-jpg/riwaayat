const TASK_KEYS = ['B1','B2','B3','B4','B5','B6','B7','B8','B9','B10'];
const TASK_VALUES = new Set(['independent','help','unable','not_attempted']);
const RATING_KEYS = ['C1','C2','C3','C4','C5','C6','C7','C8','C9','C10','C11','C12','C13','C14'];
const DEVICES = new Set(['smartphone','desktop','tablet']);
const FREQUENCIES = new Set(['never','rarely','sometimes','often','very_often']);
const OVERALL = new Set(['very_poor','poor','fair','good','excellent']);
const FEATURES = new Set([
  'product_browsing','search_filters','product_details','cart_checkout','wishlist',
  'pre_orders','ai_recommendations','currency_selector','tracking_notifications','other'
]);

function cleanText(value, max = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function validateSubmission(body = {}) {
  if (body.ageConfirmed !== true || body.consent !== true || body.testedWebsite !== true) {
    return { error: 'Please confirm that you are 18 or older, consent to participate, and have tested the website.' };
  }
  if (!DEVICES.has(body.device)) return { error: 'Please select a valid device.' };
  if (!FREQUENCIES.has(body.shoppingFrequency)) return { error: 'Please select your online-shopping frequency.' };
  if (typeof body.firstVisit !== 'boolean') return { error: 'Please indicate whether this is your first visit.' };
  if (!body.taskResults || typeof body.taskResults !== 'object' || Array.isArray(body.taskResults)) {
    return { error: 'Please complete the task-testing section.' };
  }

  const taskResults = {};
  let attempted = 0;
  for (const key of TASK_KEYS) {
    const value = body.taskResults[key];
    if (!TASK_VALUES.has(value)) return { error: `Please select an outcome for task ${key}.` };
    taskResults[key] = value;
    if (value !== 'not_attempted') attempted += 1;
  }
  if (attempted < 5) return { error: 'Please attempt at least five UAT tasks before submitting.' };

  if (!body.ratings || typeof body.ratings !== 'object' || Array.isArray(body.ratings)) {
    return { error: 'Please complete the rating section.' };
  }
  const ratings = {};
  let rated = 0;
  for (const key of RATING_KEYS) {
    const value = body.ratings[key];
    if (value === null) ratings[key] = null;
    else if (Number.isInteger(value) && value >= 1 && value <= 5) {
      ratings[key] = value;
      rated += 1;
    } else return { error: `Please choose a rating or N/A for ${key}.` };
  }
  if (rated < 5) return { error: 'Please provide at least five applicable ratings.' };
  if (!OVERALL.has(body.overallRating)) return { error: 'Please select an overall experience rating.' };

  const submittedFeatures = Array.isArray(body.usefulFeatures) ? body.usefulFeatures : [];
  if (submittedFeatures.length > 10 || submittedFeatures.some((item) => !FEATURES.has(item))) {
    return { error: 'The selected useful features are not valid.' };
  }

  return {
    data: {
      device: body.device,
      shoppingFrequency: body.shoppingFrequency,
      firstVisit: body.firstVisit,
      taskResults,
      ratings,
      overallRating: body.overallRating,
      usefulFeatures: [...new Set(submittedFeatures)],
      problemDescription: cleanText(body.problemDescription),
      improvement: cleanText(body.improvement),
      otherComments: cleanText(body.otherComments),
    },
  };
}

module.exports = { validateSubmission };
