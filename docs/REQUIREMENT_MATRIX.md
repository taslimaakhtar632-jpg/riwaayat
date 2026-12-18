# Riwaayat — Requirement-to-Implementation Matrix (version 2)

Based on the functional and non-functional requirements in the project report (section 3.2.2). "Verified (Linux)" means the feature was exercised end to end in the version 2 Linux test environment (Node.js 22, MySQL 8.0, headless Chrome). Repeat the checks on the developer's Windows machine before the final demonstration.

| # | Requirement | Implementation | Verification state |
|---|---|---|---|
| 1 | Registration/login using email or phone with JWT | Email or phone registration and login, bcrypt hashes, JWT with issuer/audience, role-based route guards | Verified (Linux): email and phone registration and login, role redirects |
| 2 | Product catalogue with search and filter (Pakistani dresses, Jamdani sarees) | Collections, subcategory/fabric/size/stock/price filters, sorting, AI smart search | Verified (Linux) |
| 3 | Shopping cart and secure PayPal checkout | Stock-aware cart, server-calculated USD amount, checkout session, PayPal order/capture verification, transactional order creation, refund on stock failure, payment ledger (Admin → Payments); **test mode** with a dummy PayPal ID for demonstrations | Verified (Linux): cart, test-mode checkout end to end (order, stock, ledger, admin notice), and real-PayPal order creation after the capture-path fix. **Real PayPal Sandbox approval not run (no credentials supplied)** |
| 4 | Pre-order of out-of-stock items with expected delivery tracking | "Pre-order now" → product page form (size, quantity, note) → `pre_orders`; admin and vendor notified; admin/vendor set expected date and status; `pre_order_history` timeline in My Account; customer cancel while reserved | Verified (Linux): the bug where pre-orders did not reach admin is fixed; the request reaches the open Admin Studio within 20 s; the date round-trip has no time-zone shift |
| 5 | Real-time order tracking with status labels | Public order-number lookup, status history, carrier and tracking number, 15-second polling | Implemented. Page verified to load; a full order flow needs a PayPal Sandbox order |
| 6 | Notifications for order confirmation, shipping and delivery | In-app notifications for orders, shipping, delivery, pre-orders and messages; 30-second polling | Verified (Linux) for pre-order and message notifications |
| 7 | Customer–vendor chat | Product-linked conversations, membership checks, 5-second polling | Verified (Linux): customer started a chat, vendor replied, customer was notified |
| 8 | Multi-currency display | USD base with reference conversions (AED, SAR, QAR, OMR, MYR, SGD, THB, BDT, PKR) | Verified (Linux). Rates are fixed reference values, not live FX |
| 9 | AI-based personalised recommendations and smart search | Hybrid recommender (TF-IDF content + item-item collaborative filtering + popularity) with explainable reasons on Home, Product, Cart and Admin Insights; NLP smart search (price/stock phrases, synonyms, typo correction, prefix completion, relevance ranking) | Verified (Linux) in API and browser; 10/10 unit tests pass. Offline relevance metrics not yet measured |
| 10 | Vendor/admin dashboard for products, orders and analytics | Admin Studio (overview, orders, products, pre-orders, customers, vendors, insights + AI panel); vendor workspace (products, orders, pre-orders) | Verified (Linux) |
| NF1 | Good usability, simple interface | Responsive layouts, clear pre-order confirmation, explanation chips on AI picks | Reviewed in screenshots; UAT survey implemented; formal 30–50 respondent study pending |
| NF2 | Reasonable performance on Android | Lightweight React bundle (about 107 kB gzipped JS) | Bundle built; no device benchmark |
| NF3 | Offline mode in weak network | Service worker app shell and cached catalogue responses | Implemented; read-only offline browsing |
| NF4 | Basic security | JWT, bcrypt, role checks, validation, rate limiting, Helmet/CSP, parameterised SQL, server-side PayPal verification | Static and functional checks; no penetration test |

| UAT1 | User acceptance testing and respondent feedback | Anonymous customer survey at `/uat-survey`; 10 task outcomes and 14 Likert statements; admin review and CSV export | Implemented in source; database/browser verification and collection of 30–50 genuine responses remain pending |

## Specification inconsistency for supervisor confirmation

The functional requirements specify JWT-based authentication, while non-functional requirement 4 names Firebase Authentication. The implementation follows the explicit JWT functional requirement and does not integrate Firebase. Confirm with the supervisor, or reword NF4 to "Basic security using JWT authentication and controlled data access".
