const test = require('node:test');
const assert = require('node:assert/strict');
const { tokenize, buildTfidf, cosineSimilarity, weightedProfile } = require('../utils/tfidf');

test('tokenize normalises words and removes common stop words', () => {
  assert.deepEqual(tokenize('The BLUE Jamdani Saree'), ['blue', 'jamdani', 'saree']);
});

test('TF-IDF produces a vector for each document', () => {
  const vectors = buildTfidf(['blue jamdani saree', 'red silk dress']);
  assert.equal(vectors.length, 2);
  assert.ok(vectors[0].has('jamdani'));
  assert.ok(vectors[1].has('silk'));
});

test('cosine similarity ranks related product text above unrelated text', () => {
  const vectors = buildTfidf(['blue jamdani saree floral weave', 'jamdani saree woven blue', 'cotton lawn kurta']);
  const related = cosineSimilarity(vectors[0], vectors[1]);
  const unrelated = cosineSimilarity(vectors[0], vectors[2]);
  assert.ok(related > unrelated);
  assert.ok(related > 0);
});

test('weighted profile combines user interaction vectors', () => {
  const vectors = buildTfidf(['Jamdani saree', 'Jamdani cotton saree']);
  const profile = weightedProfile(vectors, [3, 1]);
  assert.ok(profile.get('jamdani') > 0);
  assert.ok(profile.get('saree') > 0);
});
