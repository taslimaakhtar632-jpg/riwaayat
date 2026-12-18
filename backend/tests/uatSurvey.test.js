const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSubmission } = require('../utils/uatSurveyValidation');

function validBody() {
  return {
    ageConfirmed: true,
    consent: true,
    testedWebsite: true,
    device: 'smartphone',
    shoppingFrequency: 'sometimes',
    firstVisit: true,
    taskResults: Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`B${i + 1}`, i < 5 ? 'independent' : 'not_attempted'])
    ),
    ratings: Object.fromEntries(
      Array.from({ length: 14 }, (_, i) => [`C${i + 1}`, i < 8 ? 4 : null])
    ),
    overallRating: 'good',
    usefulFeatures: ['search_filters', 'ai_recommendations'],
    problemDescription: '  Slow product image  ',
    improvement: 'Improve filters',
    otherComments: '',
    name: 'Should not be stored',
    email: 'not-stored@example.com',
  };
}

test('UAT survey requires age confirmation, consent and website testing', () => {
  const body = validBody();
  body.consent = false;
  assert.match(validateSubmission(body).error, /consent/i);
});

test('UAT survey requires at least five attempted tasks', () => {
  const body = validBody();
  body.taskResults = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`B${i + 1}`, 'not_attempted']));
  assert.match(validateSubmission(body).error, /at least five/i);
});

test('UAT survey rejects invalid Likert values', () => {
  const body = validBody();
  body.ratings.C1 = 8;
  assert.match(validateSubmission(body).error, /rating/i);
});

test('UAT survey accepts valid anonymous data and ignores personal fields', () => {
  const result = validateSubmission(validBody());
  assert.equal(result.error, undefined);
  assert.equal(result.data.device, 'smartphone');
  assert.equal(result.data.ratings.C1, 4);
  assert.equal(result.data.ratings.C14, null);
  assert.equal(result.data.problemDescription, 'Slow product image');
  assert.equal(Object.prototype.hasOwnProperty.call(result.data, 'name'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(result.data, 'email'), false);
});
