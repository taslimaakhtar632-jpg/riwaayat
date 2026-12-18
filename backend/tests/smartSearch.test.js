const test = require('node:test');
const assert = require('node:assert/strict');
const { search, interpret, levenshtein } = require('../utils/smartSearch');

const catalog = [
  { id: 1, name: 'Baraat Velvet Lehenga', subcategory: 'formal', fabric: 'Velvet', category: 'pakistani', description: 'Rich velvet lehenga for Baraat.', price_usd: 680, stock_status: 'pre-order', total_sold: 2 },
  { id: 2, name: 'Tangail Jamdani Saree', subcategory: 'saree', fabric: 'Jamdani Cotton', category: 'jamdani', description: 'Handwoven saree.', price_usd: 265, stock_status: 'in-stock', total_sold: 5 },
  { id: 3, name: 'Chiffon Party Wear', subcategory: 'formal', fabric: 'Chiffon', category: 'pakistani', description: 'Light chiffon outfit.', price_usd: 245, stock_status: 'in-stock', total_sold: 1 },
  { id: 4, name: 'Bridal Jamdani Red & Gold', subcategory: 'saree', fabric: 'Jamdani Silk', category: 'jamdani', description: 'Bridal saree.', price_usd: 450, stock_status: 'pre-order', total_sold: 0 },
];
const ids = (q, opts) => search(catalog, q, opts).results.map(r => r.product.id);

test('levenshtein distance', () => {
  assert.equal(levenshtein('chifon', 'chiffon'), 1);
  assert.equal(levenshtein('saree', 'saree'), 0);
});

test('natural-language price and stock filters are understood', () => {
  assert.deepEqual(interpret('jamdani under 300').filters, { maxPrice: 300 });
  assert.deepEqual(interpret('saree between 200 and 400').filters, { minPrice: 200, maxPrice: 400 });
  assert.equal(interpret('pre-order bridal').filters.stock, 'pre-order');
  assert.equal(interpret('cheap saree').filters.sort, 'price-asc');
});

test('synonyms and transliterations match', () => {
  assert.deepEqual(ids('lehnga'), [1]);
  assert.ok(ids('sari').includes(2));
  assert.ok(ids('shaadi').includes(4)); // shaadi -> wedding concept -> bridal
});

test('typos are corrected and reported', () => {
  const result = search(catalog, 'chifon');
  assert.equal(result.corrected, 'chiffon');
  assert.equal(result.results[0].product.id, 3);
});

test('filters restrict results', () => {
  assert.deepEqual(ids('jamdani under 300'), [2]);
  assert.deepEqual(ids('pre-order jamdani'), [4]);
});

test('prefix completion while typing', () => {
  assert.deepEqual(ids('leh', { prefix: true }), [1]);
});
