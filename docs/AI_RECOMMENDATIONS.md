# Riwaayat — AI Recommendations and Smart Search

This document explains the "AI-based personalised recommendations and smart search" requirement (functional requirement 9) as implemented in the source code. It can be used for the report and the viva.

## 1. Where the AI appears in the website

| Page | Feature | API endpoint |
|---|---|---|
| Home | **AI Recommended for You** — personal picks, each with a reason such as "Because you viewed Dhakai Jamdani Saree". Guests get "Trending Now" until they browse. | `GET /api/recommend/for-me?limit=8&recent=7,10` |
| Product page | **You may also like** — similar pieces, with a reason such as "Also bridal wear" or "Same fabric · Silk". | `GET /api/recommend/similar/:id` |
| Product page | **Customers who viewed this also viewed** — collaborative filtering only. | `GET /api/recommend/also-viewed/:id` |
| Cart | **Complete the look** — picks based on what is in the cart. | `GET /api/recommend/cart` |
| Search box | **Smart search** suggestions as you type, with typo correction and filters it understood. | `GET /api/recommend/suggest?q=` |
| Shop search results | Results ranked by relevance ("Best match (AI)"), with a "Showing results for …" banner. | `GET /api/products?search=` |
| Admin → Insights | **AI recommendation engine** panel: learning signals, pre-order demand, products liked together. | `GET /api/admin/ai-insights` |

Source files: `backend/models/Recommend.js`, `backend/utils/smartSearch.js`, `backend/utils/tfidf.js`.

## 2. Hybrid recommender

The engine combines three techniques:

1. **Content-based filtering (TF-IDF + cosine similarity).** Every product becomes a TF-IDF vector built from its name, subcategory, fabric, description, origin and vendor. The name, type and fabric words are counted more heavily than the description. Two products are similar when the cosine of the angle between their vectors is high.
2. **Item-item collaborative filtering.** Products are also compared by *who* interacted with them. Each product has a vector over shoppers. Signals are weighted by how strong the intent is:

   | Signal | Weight |
   |---|---|
   | Purchase (paid order) | 3 |
   | Pre-order | 3 |
   | Wishlist save | 2 |
   | Cart add | 1.5 |
   | Product view | 1 |

   Repeated views are dampened with `log(1 + weight)`. A similarity backed by only a few shared shoppers is shrunk towards zero (`shared / (shared + 3)`) so a tiny data set cannot dominate. A shopper's own activity is excluded when their recommendations are scored, so "shoppers like you" really means *other* shoppers.
3. **Popularity prior.** Units sold and rating, so new shoppers still see sensible picks.

```
score = 0.60 × content + 0.30 × collaborative + 0.10 × popularity
(0.85 × content + 0.15 × popularity while no interaction data exists yet)
```

**Personal profile.** For a signed-in customer the engine builds a weighted interest profile from purchases, pre-orders, wishlist, cart and views. For a guest it uses the products recently viewed in the browser (kept in `localStorage`, last 12). Items the shopper already bought, pre-ordered, saved or put in the cart are excluded, and items already viewed are scored down, so the row always shows something new. A light diversity rule stops one vendor or subcategory from filling the whole row.

**Explainability.** Every pick carries a `reason`, chosen from the profile item it is most similar to ("Because you pre-ordered Royal Net Bridal", "Goes with Noor Embroidered Lawn Suit in your cart"). When the collaborative part dominates the score, the reason is "Popular with shoppers who like what you like".

## 3. Smart search

`utils/smartSearch.js` processes a query in five steps:

1. **Natural-language filters.** It reads the price and stock intent out of the text: `under 300`, `below $250`, `between 200 and 400`, `200-400`, `over 500`, `pre-order`, `in stock`, and `cheap` / `luxury` for sorting. Example: "red jamdani under 300" means the words *red jamdani* plus the filter *price ≤ 300*.
2. **Synonyms and transliterations.** Both the query and each product are expanded with shared concepts: sari/sarees → saree; lehnga/lengha → lehenga; shaadi/baraat/walima/mehndi/bridal → wedding; dhakai/tangail → jamdani; lal/maroon → red; kameez/shalwar → suit; and others.
3. **Typo correction.** A word that is not in the catalogue vocabulary is corrected to the closest catalogue word by Levenshtein distance (≤ 1 for short words, ≤ 2 for longer words), e.g. jamdany → jamdani, chifon → chiffon. The corrected query is shown to the shopper.
4. **Prefix completion** while typing: "leh" → lehenga.
5. **Ranking.** Cosine similarity between the query and product TF-IDF vectors, plus a boost for query coverage and for words that appear in the product name.

## 4. Tests

`npm test` in `backend` runs 10 unit tests: 4 for TF-IDF and cosine similarity (`tests/tfidf.test.js`) and 6 for smart search (`tests/smartSearch.test.js`). The smart-search tests cover filters, synonyms, typo correction, filtered results and prefix completion.

## 5. Honest limitations

- This is a classical, explainable machine-learning approach (information retrieval plus collaborative filtering). It is not a deep-learning model or a large language model, and it needs no paid API key.
- The quality of the collaborative part grows with real traffic. With the small demo data set, content similarity does most of the work.
- Each request recomputes the vectors in memory. That is fine for a catalogue of hundreds or a few thousand products. A much larger catalogue would need cached vectors or a search engine.
- No offline relevance evaluation (precision@k, recall@k) or user study has been carried out yet.
