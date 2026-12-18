/**
 * Smart search for the Riwaayat catalogue.
 *
 * 1. Natural-language filters: "red jamdani under 300", "pre-order bridal",
 *    "lawn suit between 100 and 200", "cheap kurta".
 * 2. Synonyms / transliterations: sari -> saree, lehnga -> lehenga,
 *    shaadi/baraat/walima -> wedding, dhakai/tangail -> jamdani, lal -> red ...
 * 3. Typo tolerance: unknown words are corrected to the closest catalogue word
 *    (Levenshtein distance), e.g. "jamdany" -> "jamdani", "chifon" -> "chiffon".
 * 4. Prefix completion while typing: "leh" -> lehenga.
 * 5. Ranking: TF-IDF vectors + cosine similarity, with a boost for words that
 *    appear in the product name.
 */
const { tokenize, buildTfidf, cosineSimilarity } = require('./tfidf');

// word -> concept. Both the query and every product are expanded with these
// concepts, so "baraat lehnga" finds a product described as "bridal lehenga".
const SYNONYMS = {
  sari: 'saree', saris: 'saree', sarees: 'saree', sharee: 'saree', shari: 'saree',
  lehnga: 'lehenga', lengha: 'lehenga', lahenga: 'lehenga', lehengas: 'lehenga', ghagra: 'lehenga', lehnga_choli: 'lehenga',
  kurti: 'kurta', kurtis: 'kurta', kurtas: 'kurta', kurta: 'kurta',
  kameez: 'suit', shalwar: 'suit', salwar: 'suit', suits: 'suit', piece: 'suit', unstitched: 'suit',
  dhakai: 'jamdani', tangail: 'jamdani', jamdhani: 'jamdani', jamdanee: 'jamdani',
  shaadi: 'wedding', shadi: 'wedding', bridal: 'wedding', bride: 'wedding', baraat: 'wedding', barat: 'wedding',
  walima: 'wedding', valima: 'wedding', mehndi: 'wedding', mehendi: 'wedding', nikah: 'wedding', weddings: 'wedding',
  eid: 'festive', party: 'festive', festival: 'festive', celebration: 'festive', boishakh: 'festive', puja: 'festive',
  daily: 'casual', everyday: 'casual', office: 'casual', printed: 'casual',
  formal: 'formal', evening: 'formal',
  gowns: 'gown', maxi: 'gown', frock: 'gown', anarkali: 'gown',
  dresses: 'dress', outfit: 'dress', outfits: 'dress', ensemble: 'dress',
  lal: 'red', maroon: 'red', crimson: 'red', laal: 'red',
  golden: 'gold', sona: 'gold',
  pakistan: 'pakistani', lahore: 'pakistani', karachi: 'pakistani',
  bangladesh: 'bangladeshi', bengali: 'bangladeshi', bangla: 'bangladeshi', dhaka: 'bangladeshi',
  silks: 'silk', resham: 'silk', cottons: 'cotton', khaddar: 'cotton',
};

const CHEAP_WORDS = new Set(['cheap', 'cheapest', 'affordable', 'budget', 'low', 'lowest']);
const LUXURY_WORDS = new Set(['luxury', 'premium', 'expensive', 'exclusive']);

function concept(token) { return SYNONYMS[token] || null; }

/** Tokens plus their synonym concepts. */
function expand(text) {
  const out = [];
  for (const token of tokenize(text)) {
    out.push(token);
    const c = concept(token);
    if (c && c !== token) out.push(c);
  }
  return out;
}

/** Product text for TF-IDF: name and type words count more than the description. */
function productDocument(p) {
  const name = String(p.name || '');
  const strong = [name, name, name, p.subcategory, p.subcategory, p.fabric, p.fabric].filter(Boolean).join(' ');
  const weak = [p.description, p.category, p.origin, p.vendor_name].filter(Boolean).join(' ');
  return expand(`${strong} ${weak}`).join(' ');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/** Pull price / stock / sort intent out of a natural-language query. */
function interpret(rawQuery) {
  let text = ` ${String(rawQuery || '').toLowerCase()} `;
  const filters = {};
  const take = (regex, fn) => { text = text.replace(regex, (...m) => { fn(m); return ' '; }); };

  take(/\b(?:between|from)\s*\$?\s*(\d+(?:\.\d+)?)\s*(?:and|to|-)\s*\$?\s*(\d+(?:\.\d+)?)/g, m => { filters.minPrice = Number(m[1]); filters.maxPrice = Number(m[2]); });
  take(/\$?\s*(\d+(?:\.\d+)?)\s*(?:-|to)\s*\$?\s*(\d+(?:\.\d+)?)\s*(?:usd|dollars?|\$)?/g, m => { filters.minPrice = Number(m[1]); filters.maxPrice = Number(m[2]); });
  take(/\b(?:under|below|less than|cheaper than|upto|up to|max|maximum|within)\s*\$?\s*(\d+(?:\.\d+)?)\s*(?:usd|dollars?)?/g, m => { filters.maxPrice = Number(m[1]); });
  take(/\b(?:over|above|more than|min|minimum|from)\s*\$?\s*(\d+(?:\.\d+)?)\s*(?:usd|dollars?)?/g, m => { filters.minPrice = Number(m[1]); });
  take(/\bpre[\s-]?orders?\b|\bmade[\s-]to[\s-]order\b/g, () => { filters.stock = 'pre-order'; });
  take(/\bin[\s-]stock\b|\bavailable now\b|\bready to ship\b/g, () => { filters.stock = 'in-stock'; });

  const words = tokenize(text);
  const kept = [];
  for (const w of words) {
    if (CHEAP_WORDS.has(w)) { filters.sort = 'price-asc'; continue; }
    if (LUXURY_WORDS.has(w)) { filters.sort = 'price-desc'; continue; }
    kept.push(w);
  }
  return { text: kept.join(' '), filters };
}

/**
 * Rank products for a query.
 * @returns {{ results: Array<{product, score}>, corrected: string|null, interpreted: object, terms: string[] }}
 */
function search(products, rawQuery, { prefix = false } = {}) {
  const { text, filters } = interpret(rawQuery);
  const docs = products.map(productDocument);

  // Vocabulary for correction / completion, with document frequency.
  const vocab = new Map();
  docs.forEach(doc => new Set(doc.split(' ')).forEach(t => vocab.set(t, (vocab.get(t) || 0) + 1)));
  Object.keys(SYNONYMS).forEach(k => { if (!vocab.has(k)) vocab.set(k, 0); });

  const original = tokenize(text);
  const corrections = [];
  const terms = [];
  original.forEach((token, index) => {
    if (vocab.has(token) || /^\d+$/.test(token)) { terms.push(token); return; }
    const isLast = index === original.length - 1;
    if (prefix && isLast && token.length >= 2) {
      const completions = [...vocab.entries()].filter(([w, df]) => df > 0 && w.startsWith(token)).sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (completions.length) { completions.forEach(([w]) => terms.push(w)); return; }
    }
    if (token.length < 3) { terms.push(token); return; }
    const maxDistance = token.length <= 4 ? 1 : 2;
    let best = null;
    for (const [word, df] of vocab) {
      if (word.length < 3) continue;
      const d = levenshtein(token, word);
      if (d <= maxDistance && (!best || d < best.d || (d === best.d && df > best.df))) best = { word, d, df };
    }
    if (best) { terms.push(best.word); corrections.push([token, best.word]); }
    else terms.push(token);
  });

  const queryTokens = expand(terms.join(' '));
  const passesFilters = (p) => {
    const price = Number(p.price_usd);
    if (filters.maxPrice != null && price > filters.maxPrice) return false;
    if (filters.minPrice != null && price < filters.minPrice) return false;
    if (filters.stock && p.stock_status !== filters.stock) return false;
    return true;
  };

  let results;
  if (!queryTokens.length) {
    // Only filters such as "under 300" or "pre-order": rank by popularity.
    results = products.filter(passesFilters).map(product => ({
      product, score: Math.log1p(Number(product.total_sold || 0)) + Number(product.rating || 0) / 10,
    }));
  } else {
    const vectors = buildTfidf([...docs, queryTokens.join(' ')]);
    const queryVector = vectors[vectors.length - 1];
    const querySet = new Set(queryTokens);
    results = products.map((product, i) => {
      if (!passesFilters(product)) return null;
      const docSet = new Set(docs[i].split(' '));
      const matched = [...querySet].filter(t => docSet.has(t)).length;
      if (!matched) return null;
      const nameTokens = new Set(expand(product.name));
      const nameHits = terms.filter(t => nameTokens.has(t) || nameTokens.has(concept(t))).length;
      const coverage = matched / querySet.size;
      const score = cosineSimilarity(queryVector, vectors[i]) + 0.25 * coverage + 0.15 * (nameHits / Math.max(1, terms.length));
      return { product, score };
    }).filter(Boolean);
  }
  results.sort((a, b) => b.score - a.score);

  const corrected = corrections.length
    ? corrections.reduce((q, [from, to]) => q.replace(new RegExp(`\\b${from}\\b`, 'i'), to), String(rawQuery))
    : null;
  return { results, corrected, interpreted: filters, terms };
}

module.exports = { search, interpret, expand, productDocument, levenshtein, SYNONYMS };
