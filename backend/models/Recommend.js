/**
 * Riwaayat AI recommendation engine (hybrid recommender).
 *
 *  - Content-based filtering: every product is turned into a TF-IDF vector from
 *    its name, type, fabric, description, origin and artisan, and compared with
 *    cosine similarity.
 *  - Collaborative filtering (item-item): products are also compared by WHO
 *    interacted with them. Signals are weighted: purchase 3, pre-order 3,
 *    wishlist 2, cart 1.5, view 1. Two products liked by the same shoppers are
 *    considered similar even if their descriptions differ.
 *  - Popularity prior: units sold and rating, so new visitors still get good picks.
 *
 * final score = 0.60 * content + 0.30 * collaborative + 0.10 * popularity
 * (content 0.85 / popularity 0.15 when there is no interaction data yet).
 * Every recommendation carries a human-readable `reason` (explainable AI).
 */
const db = require('../config/db');
const { buildTfidf, cosineSimilarity, weightedProfile } = require('../utils/tfidf');
const smart = require('../utils/smartSearch');

const baseSelect = `
  SELECT p.*, v.business_name AS vendor_name, v.origin_country AS vendor_country
    FROM products p JOIN vendors v ON v.id = p.vendor_id
`;

const SIGNAL_WEIGHT = { bought: 3, preorder: 3, wishlist: 2, cart: 1.5, view: 1, recent: 1 };
const clampLimit = (value, fallback, max = 30) => Math.min(max, Math.max(1, Number(value) || fallback));

async function loadCatalog() {
  const [rows] = await db.query(`${baseSelect} WHERE p.is_active = 1`);
  const vectors = buildTfidf(rows.map(smart.productDocument));
  const index = new Map(rows.map((p, i) => [Number(p.id), i]));
  return { products: rows, vectors, index };
}

/** item -> Map(user -> weight), built from every customer interaction. */
async function loadInteractions() {
  const [rows] = await db.query(`
    SELECT user_id, product_id, SUM(w) AS w FROM (
      SELECT o.user_id, oi.product_id, 3 AS w
        FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.payment_status = 'paid'
      UNION ALL SELECT user_id, product_id, 3 FROM pre_orders WHERE status <> 'cancelled'
      UNION ALL SELECT user_id, product_id, 2 FROM wishlist_items
      UNION ALL SELECT user_id, product_id, 1.5 FROM cart_items
      UNION ALL SELECT user_id, product_id, 1 FROM product_views WHERE user_id IS NOT NULL
    ) t GROUP BY user_id, product_id`);
  const items = new Map();
  rows.forEach(({ user_id, product_id, w }) => {
    const pid = Number(product_id);
    if (!items.has(pid)) items.set(pid, new Map());
    items.get(pid).set(Number(user_id), Math.log1p(Number(w))); // dampen repeated views
  });
  return items;
}

// Significance weighting: a similarity backed by only one or two shared
// shoppers is shrunk towards 0, so a tiny data set cannot dominate.
const SHRINKAGE = 3;
function itemCosine(items, a, b, skipUser = null) {
  const va = items.get(Number(a)); const vb = items.get(Number(b));
  if (!va || !vb) return 0;
  let dot = 0; let na = 0; let nb = 0; let shared = 0;
  for (const [user, w] of va) if (user !== skipUser) na += w * w;
  for (const [user, w] of vb) if (user !== skipUser) nb += w * w;
  for (const [user, w] of va) {
    if (user === skipUser) continue; // a shopper's own clicks are not "other shoppers"
    const other = vb.get(user); if (other) { dot += w * other; shared += 1; }
  }
  if (!na || !nb || !shared) return 0;
  return (dot / Math.sqrt(na * nb)) * (shared / (shared + SHRINKAGE));
}

function popularity(product, maxSold) {
  const sold = Math.log1p(Number(product.total_sold || 0)) / Math.log1p(Math.max(1, maxSold));
  return 0.7 * sold + 0.3 * (Number(product.rating || 0) / 5);
}

/** Avoid a wall of near-identical picks: at most `perGroup` per subcategory+vendor early on. */
function diversify(scored, limit, perGroup = 2) {
  const picked = []; const later = []; const seen = new Map();
  for (const item of scored) {
    const key = `${item.product.subcategory}|${item.product.vendor_id}`;
    const n = seen.get(key) || 0;
    if (n < perGroup) { picked.push(item); seen.set(key, n + 1); } else later.push(item);
    if (picked.length >= limit) break;
  }
  return [...picked, ...later].slice(0, limit);
}

const STYLE_CONCEPTS = ['wedding', 'festive', 'formal', 'casual', 'saree', 'lehenga', 'suit', 'gown', 'kurta'];
const STYLE_TEXT = { wedding: 'Also bridal wear', festive: 'Also festive wear', formal: 'Also formal wear', casual: 'Also everyday wear', saree: 'Another saree you may love', lehenga: 'Another lehenga', suit: 'Another suit', gown: 'Another gown', kurta: 'Another kurta' };
function styleConcepts(p) { return new Set(smart.expand([p.name, p.subcategory].filter(Boolean).join(' '))); }

function attributeReason(source, candidate) {
  const a = styleConcepts(source); const b = styleConcepts(candidate);
  const sharedStyle = STYLE_CONCEPTS.find(c => a.has(c) && b.has(c));
  if (sharedStyle && sharedStyle !== 'saree') return STYLE_TEXT[sharedStyle];
  if (source.fabric && candidate.fabric && source.fabric === candidate.fabric) return `Same fabric · ${candidate.fabric}`;
  if (source.subcategory && source.subcategory === candidate.subcategory) return `Also ${candidate.subcategory} wear`;
  if (source.vendor_id === candidate.vendor_id) return `From ${candidate.vendor_name}`;
  if (source.category === candidate.category) return candidate.category === 'jamdani' ? 'Jamdani heritage weave' : 'Pakistani couture';
  return 'Similar style';
}

const SIGNAL_TEXT = {
  bought: name => `Because you bought ${name}`,
  preorder: name => `Because you pre-ordered ${name}`,
  wishlist: name => `Because you saved ${name}`,
  cart: name => `Goes with ${name} in your cart`,
  view: name => `Because you viewed ${name}`,
  recent: name => `Because you viewed ${name}`,
};

/**
 * Core hybrid ranking. `seeds` = [{ id, weight, signal }] describing what the
 * shopper has shown interest in.
 */
function rankFromSeeds({ products, vectors, index }, interactions, seeds, { exclude = new Set(), penalise = new Set(), limit = 8, selfUserId = null } = {}) {
  const self = selfUserId ? Number(selfUserId) : null;
  const validSeeds = seeds.filter(s => index.has(Number(s.id)));
  if (!validSeeds.length) return [];
  const seedVectors = validSeeds.map(s => vectors[index.get(Number(s.id))]);
  const profile = weightedProfile(seedVectors, validSeeds.map(s => s.weight));
  const hasCollab = interactions.size > 0;
  const maxSold = Math.max(1, ...products.map(p => Number(p.total_sold || 0)));
  const seedWeightTotal = validSeeds.reduce((sum, s) => sum + s.weight, 0) || 1;

  const scored = [];
  products.forEach((product, i) => {
    const pid = Number(product.id);
    if (exclude.has(pid) || product.stock_status === 'sold-out') return;
    const content = cosineSimilarity(profile, vectors[i]);
    let collab = 0;
    if (hasCollab) {
      for (const seed of validSeeds) if (Number(seed.id) !== pid) collab += seed.weight * itemCosine(interactions, seed.id, pid, self);
      collab /= seedWeightTotal;
    }
    const pop = popularity(product, maxSold);
    let score = hasCollab ? 0.6 * content + 0.3 * collab + 0.1 * pop : 0.85 * content + 0.15 * pop;
    if (penalise.has(pid)) score *= 0.5;

    // Explain the pick with the seed it is most similar to.
    let bestSeed = validSeeds[0]; let bestSim = -1;
    validSeeds.forEach((seed, k) => {
      if (Number(seed.id) === pid) return;
      const sim = cosineSimilarity(seedVectors[k], vectors[i]);
      if (sim > bestSim) { bestSim = sim; bestSeed = seed; }
    });
    const seedProduct = products[index.get(Number(bestSeed.id))];
    const reason = hasCollab && 0.3 * collab > 0.6 * content && collab > 0.15
      ? 'Popular with shoppers who like what you like'
      : (SIGNAL_TEXT[bestSeed.signal] || SIGNAL_TEXT.view)(seedProduct.name);
    scored.push({ product, score, reason, content, collab });
  });
  scored.sort((a, b) => b.score - a.score);
  return diversify(scored, limit).map(({ product, score, reason }) => ({ ...product, reason, ai_score: Number(score.toFixed(4)) }));
}

const Recommend = {
  async trackView(productId, userId = null) {
    const [[product]] = await db.query('SELECT category, is_active FROM products WHERE id = ? LIMIT 1', [productId]);
    if (!product || !product.is_active) return;
    await db.query('INSERT INTO product_views (product_id, user_id, category) VALUES (?, ?, ?)', [productId, userId, product.category]);
  },

  /**
   * Personalised picks. Signed-in shoppers: purchases, pre-orders, wishlist,
   * cart and views. Guests: the product IDs they recently viewed (sent by the
   * browser), so recommendations work before sign-in too.
   */
  async forUser(userId, { limit = 8, recentIds = [] } = {}) {
    const safeLimit = clampLimit(limit, 8);
    const seeds = []; const exclude = new Set(); const penalise = new Set();

    if (userId) {
      const [rows] = await db.query(
        `SELECT oi.product_id AS id, 'bought' AS sig, MAX(o.created_at) AS at
           FROM order_items oi JOIN orders o ON o.id = oi.order_id
          WHERE o.user_id = ? AND o.payment_status = 'paid' GROUP BY oi.product_id
         UNION ALL SELECT product_id, 'preorder', MAX(created_at) FROM pre_orders WHERE user_id = ? AND status <> 'cancelled' GROUP BY product_id
         UNION ALL SELECT product_id, 'wishlist', MAX(added_at) FROM wishlist_items WHERE user_id = ? GROUP BY product_id
         UNION ALL SELECT product_id, 'cart', NOW() FROM cart_items WHERE user_id = ? GROUP BY product_id
         UNION ALL SELECT product_id, 'view', MAX(created_at) FROM product_views WHERE user_id = ? GROUP BY product_id`,
        [userId, userId, userId, userId, userId]
      );
      const bestById = new Map();
      rows.forEach(row => {
        const id = Number(row.id);
        const weight = SIGNAL_WEIGHT[row.sig];
        const current = bestById.get(id);
        if (!current) bestById.set(id, { id, weight, signal: row.sig });
        else { current.weight += weight * 0.5; if (weight > SIGNAL_WEIGHT[current.signal]) current.signal = row.sig; }
        if (['bought', 'preorder', 'wishlist', 'cart'].includes(row.sig)) exclude.add(id);
        if (row.sig === 'view') penalise.add(id);
      });
      seeds.push(...bestById.values());
    }
    // Guest / session history (most recent first gets the highest weight).
    recentIds.slice(0, 12).forEach((id, i) => {
      const pid = Number(id);
      if (!Number.isSafeInteger(pid) || pid <= 0 || seeds.some(s => s.id === pid)) return;
      seeds.push({ id: pid, weight: SIGNAL_WEIGHT.recent * (1 - i * 0.06), signal: 'recent' });
      exclude.add(pid); // the shopper has just seen it; show something new
    });

    if (!seeds.length) return { items: await this.popular({ limit: safeLimit }), personalized: false };
    const [catalog, interactions] = await Promise.all([loadCatalog(), loadInteractions()]);
    const items = rankFromSeeds(catalog, interactions, seeds, { exclude, penalise, limit: safeLimit, selfUserId: userId });
    return items.length ? { items, personalized: true } : { items: await this.popular({ limit: safeLimit }), personalized: false };
  },

  async popular({ limit = 8 } = {}) {
    const [rows] = await db.query(
      `${baseSelect} WHERE p.is_active = 1 AND p.stock_status <> 'sold-out'
        ORDER BY p.is_featured DESC, p.total_sold DESC, p.rating DESC, p.created_at DESC LIMIT ?`, [clampLimit(limit, 8)]
    );
    return rows.map(p => ({ ...p, reason: 'Trending on Riwaayat' }));
  },

  /** "You may also like" on the product page: content + collaborative similarity. */
  async similar(productId, { limit = 4 } = {}) {
    const catalog = await loadCatalog();
    const i = catalog.index.get(Number(productId));
    if (i === undefined) return [];
    const source = catalog.products[i];
    const interactions = await loadInteractions();
    const hasCollab = interactions.size > 0;
    return catalog.products.map((candidate, j) => {
      if (j === i || candidate.stock_status === 'sold-out') return null;
      const content = cosineSimilarity(catalog.vectors[i], catalog.vectors[j]);
      const collab = hasCollab ? itemCosine(interactions, source.id, candidate.id) : 0;
      return { candidate, score: hasCollab ? 0.7 * content + 0.3 * collab : content };
    }).filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, clampLimit(limit, 4, 12))
      .map(({ candidate, score }) => ({ ...candidate, reason: attributeReason(source, candidate), ai_score: Number(score.toFixed(4)) }));
  },

  /** "Customers who viewed this also viewed" — pure collaborative filtering. */
  async alsoViewed(productId, { limit = 4 } = {}) {
    const interactions = await loadInteractions();
    if (!interactions.has(Number(productId))) return [];
    const catalog = await loadCatalog();
    return catalog.products
      .filter(p => Number(p.id) !== Number(productId) && p.stock_status !== 'sold-out')
      .map(p => ({ p, score: itemCosine(interactions, productId, p.id) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, clampLimit(limit, 4, 12))
      .map(({ p, score }) => ({ ...p, reason: 'Shoppers who viewed this also viewed', ai_score: Number(score.toFixed(4)) }));
  },

  /** "Complete the look" on the cart page. */
  async forCart(userId, { limit = 4 } = {}) {
    if (!userId) return [];
    const [cart] = await db.query('SELECT product_id FROM cart_items WHERE user_id = ?', [userId]);
    if (!cart.length) return [];
    const exclude = new Set(cart.map(r => Number(r.product_id)));
    const seeds = cart.map(r => ({ id: Number(r.product_id), weight: 1, signal: 'cart' }));
    const [catalog, interactions] = await Promise.all([loadCatalog(), loadInteractions()]);
    return rankFromSeeds(catalog, interactions, seeds, { exclude, limit: clampLimit(limit, 4, 12), selfUserId: userId });
  },

  /** Search-as-you-type suggestions with typo correction and natural-language filters. */
  async suggest(q, { limit = 6 } = {}) {
    const term = String(q || '').trim();
    if (!term) return { items: [], corrected: null, interpreted: {} };
    const { products } = await loadCatalog();
    const { results, corrected, interpreted } = smart.search(products, term, { prefix: true });
    const items = results.slice(0, clampLimit(limit, 6, 12)).map(({ product }) => ({
      id: product.id, name: product.name, primary_image: product.primary_image, price_usd: product.price_usd,
      category: product.category, subcategory: product.subcategory, stock_status: product.stock_status, vendor_name: product.vendor_name,
    }));
    return { items, corrected, interpreted };
  },

  /** Store-wide AI insight for the admin dashboard. */
  async insights() {
    const interactions = await loadInteractions();
    const [[signals]] = await db.query(`
      SELECT (SELECT COUNT(*) FROM product_views) AS views,
             (SELECT COUNT(*) FROM wishlist_items) AS wishlist,
             (SELECT COUNT(*) FROM cart_items) AS cart,
             (SELECT COUNT(*) FROM pre_orders WHERE status <> 'cancelled') AS pre_orders,
             (SELECT COUNT(*) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.payment_status = 'paid') AS purchases`);
    const [demand] = await db.query(
      `SELECT p.id, p.name, p.stock_status, COALESCE(SUM(po.qty), 0) AS requested, COUNT(po.id) AS requests
         FROM pre_orders po JOIN products p ON p.id = po.product_id
        WHERE po.status <> 'cancelled'
        GROUP BY p.id, p.name, p.stock_status ORDER BY requested DESC LIMIT 5`);
    // Strongest "bought/liked together" pairs from the collaborative model.
    const ids = [...interactions.keys()];
    const pairs = [];
    const sharedShoppers = (a, b) => [...interactions.get(a).keys()].filter(u => interactions.get(b).has(u)).length;
    for (let a = 0; a < ids.length; a += 1) {
      for (let b = a + 1; b < ids.length; b += 1) {
        // Only report pairs backed by at least two different shoppers.
        if (sharedShoppers(ids[a], ids[b]) < 2) continue;
        const score = itemCosine(interactions, ids[a], ids[b]);
        if (score > 0) pairs.push({ a: ids[a], b: ids[b], score });
      }
    }
    pairs.sort((x, y) => y.score - x.score);
    const top = pairs.slice(0, 5);
    let names = new Map();
    if (top.length) {
      const [rows] = await db.query('SELECT id, name FROM products WHERE id IN (?)', [[...new Set(top.flatMap(p => [p.a, p.b]))]]);
      names = new Map(rows.map(r => [Number(r.id), r.name]));
    }
    return {
      model: 'Hybrid recommender: TF-IDF content similarity + item-item collaborative filtering + popularity',
      signals,
      shoppers_modelled: new Set([...interactions.values()].flatMap(m => [...m.keys()])).size,
      products_with_signals: interactions.size,
      pre_order_demand: demand,
      liked_together: top.map(p => ({ a: names.get(p.a), b: names.get(p.b), score: Number(p.score.toFixed(3)) })),
    };
  },
};

module.exports = Recommend;
