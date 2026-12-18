# Riwaayat — Test and Verification Checklist (version 2)

Section A records the earlier baseline tests executed on 3 December 2026 in Ubuntu 24.04, Node.js 22.23, MySQL 8.0.46 and headless Chrome. The 14 December 2026 vendor-dashboard update has a separate verification record below: only checks explicitly marked as current-update PASS were run in the available environment. Section B is the functional checklist. Repeat all relevant checks on the developer's Windows/MySQL machine, recording the date, browser, account and screenshot, before the final demonstration.

## A. Executed tests (version 2)

| ID | Test | Result | Evidence / limitation |
|---|---|---|---|
| A01 | Backend JavaScript syntax | PASS | `node --check` on every backend `.js` file. |
| A02 | Backend unit tests | PASS | `npm test`: 10 passed, 0 failed (4 TF-IDF/cosine, 6 smart search). |
| A03 | Frontend production build | PASS | `npm ci` and `vite build` completed (about 347 kB JS, 107 kB gzipped). |
| A04 | Fresh database set-up | PASS | `db:init`, `db:migrate` (v2, v3, v4) and `db:seed` succeeded; `/api/health` returned `database: connected`. |
| A05 | Existing-database upgrade | PASS | With `pre_order_history` dropped, restarting the API recreated it automatically; no data was lost. |
| A06 | Original pre-order bug reproduced | CONFIRMED | Version 1: the card "Pre-order" button called `POST /api/cart`, the server answered 409, the browser ignored the error, and no `pre_orders` row was created. |
| A07 | Pre-order fix, end to end | PASS | Card "Pre-order now" → product page → confirm (qty 2, note) → "PO-1 received". The admin, already on Admin Studio, saw a badge and the notice "1 new pre-order request received" within 20 s without reloading. |
| A08 | Pre-order date and status update | PASS | Admin set 2027-01-20 / In production. The date input still showed 2027-01-20 after saving (no time-zone shift). The customer timeline showed "Jan 20, 2027" and two dated steps, and the customer received a notification. |
| A09 | Pre-order permissions | PASS | Vendor sees only own-product requests; vendor update of another vendor's request → 403; admin/vendor placing a pre-order → guided message; invalid size → 422; in-stock product → 409 "Add it to your cart instead"; customer cancel while reserved works, after production → 409. |
| A10 | AI recommendations (browser) | PASS | Guest: "Trending" before browsing, "AI Recommended for You" after viewing 2 products. Customer: picks with reasons ("Because you pre-ordered …", "Because you viewed …"). Product page: "You may also like" with reasons and "Customers who viewed this also viewed". Cart: "Complete the look". |
| A11 | Smart search (browser) | PASS | "red jamdany under 300" → "Showing results for 'red jamdani under 300'", chip "Under $300", 3 matching sarees ≤ $300; shop results sorted by "Best match (AI)". |
| A12 | Admin AI insights | PASS | Insights shows signals, shoppers modelled, pre-order demand and liked-together pairs (only pairs backed by 2+ shoppers). |
| A13 | Page smoke test | PASS | Home, Shop, both collections, Product, Cart, Checkout, Wishlist, Messages, Account, Pre-orders tab, Track order and 404 all loaded with 0 JavaScript errors. |
| A14 | API regression | PASS | Phone registration/login; validation (no identifier, short password, duplicate phone, wrong password); role protection (customer/vendor → admin API 403, customer → vendor API 403); vendor editing another vendor's product → 403; wishlist add/remove; chat with vendor reply + notification; unrelated users reading a conversation → 403; currency list. |
| A14b | UI checks | PASS | Shop fabric filter (16 → 2), currency switch USD → PKR, customer redirected away from /admin and /vendor dashboards, phone width (390 px) shows no sideways scrolling on Home/Shop/Product/Account/Cart after the header fix. |
| A15a | PayPal test mode (dummy PayPal ID) | PASS | Browser: cart → checkout → "Pay with PayPal (test mode)" → dummy ID `buyer.malaysia@example.com` → order RW-… created, confirmation shows TESTCAP transaction ID and TEST label, cart emptied, stock reduced, sold count increased. The admin (already on Payments) saw "New test payment received: $260.00" within 20 s; the ledger row shows payer ID, transaction ID, TEST and amount; the Test balance updated; Orders shows a TEST chip; the revenue card says "Includes … test payments". Repeated capture returned the same order (no duplicate). Invalid dummy ID → 422; another account's checkout → 404; admin account → 403; cancel → "No order has been placed". Phone-width dialog fits. |
| A15b | Test-mode safety switch | PASS | `testModeEnabled()` is false for NODE_ENV=production, PAYPAL_MODE=live (even with PAYMENT_TEST_MODE=true), PAYMENT_TEST_MODE=false, and when PayPal keys exist without the flag. |
| A15c | Real PayPal order-creation path | PASS (after fix) | Found and fixed a defect: the session lookup omitted `paypal_order_id` and `amount_usd`, so every real capture failed the match check and would have been auto-refunded. With a simulated verified capture, the fixed code created the order and a `sandbox` ledger row. |
| A15 | PayPal Sandbox approval/capture/refund | NOT RUN | No Sandbox Client ID or Secret supplied. Without credentials, create-order correctly returns "PayPal is not configured". |
| A16 | Windows environment | NOT RUN | Repeat section B on the developer's Windows/MySQL machine. |

| A17 | Current backend syntax and unit tests | PASS (current handover update) | `node --check` on backend JavaScript files; `npm test`: 14 passed, 0 failed, including four UAT validation tests. |
| A18 | Current frontend JavaScript/JSX syntax | PASS (current handover update) | 42 frontend `.js`/`.jsx` files parsed without syntax errors using the installed TypeScript parser. |
| A19 | Current frontend production build | NOT VERIFIED in this environment | `npm ci` timed out and Vite was unavailable; rerun `npm install` and `npm run build` on the target Windows machine. |
| A20 | UAT MySQL migration and browser submission | PENDING | No MySQL server was available in this environment; verify migration v6, public submission and Admin Studio CSV export on the target machine. |
| A21 | Current CSS parsing | PASS (14 Dec update) | `main.css`, `admin.css` and `vendor.css` parsed with PostCSS without errors. |
| A22 | Current frontend relative imports | PASS (14 Dec update) | Static scan found no missing local imports in frontend source. |
| A23 | Vendor Studio responsive CSS preview | PASS (14 Dec update) | Static style fixture checked at 1440 px and 390 px; document width matched viewport at both sizes. This is a CSS preview, not a live React browser test. |
| A24 | Current live API / MySQL integration | NOT RUN | No configured `.env` credentials or running MySQL service were available; do not treat static checks or unit tests as live API verification. |
| A25 | Vendor Studio live interactions | PENDING | Repeat B33 on the target machine with a vendor account; test add/edit/archive, search/filter, pre-order update, order status update and role isolation. |


## B. Functional tests to execute on Windows

| ID | Requirement | Test steps | Expected result | Status |
|---|---|---|---|---|
| B01 | Registration by email | Register with email and password. | Customer account is created; password is stored as a bcrypt hash. | PASS (Linux) |
| B02 | Registration by phone | Register with phone only. | Customer account is created; duplicate phone is rejected. | PASS (Linux) |
| B03 | Registration validation | Submit with neither email nor phone; submit weak password. | Request is rejected with validation feedback. | PASS (Linux) |
| B04 | Login by email/phone | Sign in using each identifier; try an incorrect password. | Both valid identifiers work; invalid credentials are rejected. | PASS (Linux) |
| B05 | Role protection | Test customer, vendor and admin against `/admin/dashboard` and `/vendor/dashboard`. | Customer cannot access either workspace; vendor only vendor workspace; admin only admin workspace. | PASS (Linux) |
| B06 | Product catalogue | Browse Pakistani and Jamdani collections; search; apply fabric, size, stock and price filters; sort. | Matching active products are displayed. | PASS (Linux) |
| B07 | Product administration | Admin creates, edits, archives and permanently deletes an unreferenced product. | Changes persist; permanent delete is blocked for products referenced by orders/pre-orders. | Pending (Windows/PayPal) |
| B08 | Vendor product isolation | Vendor A edits/archives Vendor B's product. | API rejects the operation with HTTP 403. | PASS (Linux) |
| B09 | Cart stock validation | Add an in-stock item; increase quantity above available stock; add pre-order/sold-out item. | In-stock item succeeds within stock; invalid quantities/statuses are rejected. | PASS (Linux) |
| B10 | Wishlist | Add, remove and reload a saved product. | Wishlist persists for the signed-in user. | PASS (Linux) |
| B11 | Pre-order request | On Shop → Pre-order, click a card's "Pre-order now", choose size/quantity, confirm. | Success panel shows PO number; request appears in My Account and in Admin Studio (badge within 20 s, no reload). | PASS (Linux) |
| B12 | Pre-order status/date | Admin changes status and expected date. | Customer sees updated status/date and receives an in-app notification. | PASS (Linux) |
| B13 | PayPal Sandbox checkout | Configure matching frontend/backend Sandbox credentials and use a Sandbox buyer. | PayPal approval and completed capture create exactly one paid order. | Pending (Windows/PayPal) |
| B14 | Tampered payment amount | Change browser-supplied amount or currency; attempt another user's PayPal order ID. | Server rejects mismatch; no paid order is created. | Pending (Windows/PayPal) |
| B15 | Duplicate capture | Submit capture for the same PayPal order twice. | Existing completed order is returned; duplicate order is not created. | Pending (Windows/PayPal) |
| B16 | Insufficient stock at capture | Reduce stock after PayPal order creation but before capture. | No overselling; backend attempts full refund and records refund-pending if it cannot confirm completion. | Pending (Windows/PayPal) |
| B17 | Order tracking | Update order status and keep tracking page open. | Tracking page refreshes within approximately 15 seconds and shows status history. | Pending (Windows/PayPal) |
| B18 | Notifications | Change order to shipped/delivered and send a vendor reply. | In-app notifications appear after polling refresh. | Pending (Windows/PayPal) |
| B19 | Customer–vendor chat | Customer starts a product conversation; vendor replies; attempt access as unrelated user. | Both parties can exchange messages; unrelated user receives HTTP 403. | PASS (Linux) |
| B20 | Multi-currency display | Switch between USD, MYR, SAR, BDT and PKR. | Display prices convert using configured reference rates; PayPal remains USD. | PASS (Linux) |
| B21 | AI recommendations/search | View products, save to wishlist, add to cart/purchase in test data; inspect recommendations and suggestions. | Recommendations reflect content/behaviour signals; suggestions return relevant products. | PASS (Linux) |
| B22 | Admin/vendor dashboards | Check counts, product management, order lists, pre-orders, vendor verification and insights. | Role-appropriate records and actions persist. | PASS (Linux) |
| B23 | Offline mode | Load catalogue while online, then disable network and reload. | App shell and cached product data may be browsed; checkout and write actions show connection requirement. | Pending (Windows/PayPal) |
| B24 | Responsive/mobile | Test common Android-sized viewport and desktop. | Navigation, catalogue, product detail and checkout remain usable without horizontal overflow. | PASS (Linux) |

| B29 | Test-mode payment | Leave PayPal keys empty; check out with a dummy PayPal ID. | Order is created, stock is reduced, and Admin → Payments shows the payment marked TEST within 20 s. | PASS (Linux) |
| B25 | Pre-order expected-delivery timeline | Admin moves a request through In production → Ready → Converted with a date. | Customer timeline shows each step with date/time; date is identical to the one entered. | PASS (Linux) |
| B26 | Vendor pre-orders | Sign in as the vendor that owns the product. | Vendor dashboard lists the request and can update it; other vendors cannot. | PASS (Linux) |
| B27 | Smart search phrases | Search "pre-order bridal", "cheap kurta", "sari between 200 and 300", "chifon". | Filters/sort chips appear; typo corrected; relevant items listed. | PASS (Linux) |
| B28 | Guest personalisation | As a guest, view two Jamdani sarees, return to Home. | Home row changes to "AI Recommended for You" with Jamdani picks. | PASS (Linux) |

| B30 | Public UAT survey | Open `/uat-survey` as a guest, confirm age/consent/tested-site gates, attempt at least five tasks, complete ratings and submit. | Anonymous response is saved once; no name/contact/payment details are requested. |
| B31 | UAT admin results/export | Sign in as admin → Reports → UAT Survey. | Response count, task outcome counts and Likert averages load; CSV export contains the anonymous response data. Non-admin users cannot access `/api/admin/uat-survey`. |
| B32 | UAT validation and privacy | Try submitting without consent, without age confirmation, with fewer than five tasks attempted, or with invalid rating values. | Server rejects invalid submissions; valid submissions do not store participant names, emails, phone numbers or IP addresses. |

| B33 | Vendor Studio redesign and responsive navigation | Sign in as vendor. Check dashboard shell, sidebar links, metrics, inventory snapshot, add/edit/archive form, product search and collection filter, pre-order date/status save, order status control; repeat at desktop and 390 px mobile width. | Vendor-only workspace renders without storefront header/footer; links scroll to the right sections; controls remain usable; no horizontal page overflow; vendor data and permissions remain unchanged. | PENDING (developer machine) |

## C. Final local verification commands

1. Back up the existing MySQL database.
2. From `backend`, run `npm run db:migrate` (applies v2–v6; safe to re-run).
3. Confirm `http://localhost:4000/api/health` returns HTTP 200 with `database: connected`.
4. From `frontend`, run `npm install` and `npm run build`.
5. Start both servers and execute B01–B32.
6. Do not mark PayPal Sandbox as passed until a Sandbox buyer approves payment and the backend records a verified completed capture ID.
7. Do not use live PayPal credentials until all Sandbox tests pass and HTTPS production deployment is ready.

## UAT collection note

The UAT survey form and response-storage workflow are included in this package. Real respondent collection is a separate activity: obtain 30–50 eligible completed responses before reporting survey findings. The survey results must not be fabricated. Follow `docs/UAT_SURVEY_GUIDE.md`.
