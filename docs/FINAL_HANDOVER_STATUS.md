# Final Handover Status — Riwaayat version 2 (14 December 2026)

## Work included in this version

### Pre-order bug ("pre-order not showing in admin") — fixed
- **Cause.** The "Pre-order" button on product cards called the normal add-to-cart API (`POST /api/cart`). The server correctly rejected pre-order products with HTTP 409, but `ProductCard.jsx` ignored the error. Nothing was saved and nothing appeared in Admin Studio.
- **Fix.** The card button ("Pre-order now") opens the product page. There the customer confirms size, quantity and an optional note, and the request is saved through `POST /api/pre-orders`. A success panel shows the PO number with a link to track it.
- **Admin.** New requests show as a badge on the Pre-orders menu item, a panel on the Overview page and a notice. Admin Studio checks for new requests every 20 seconds, so no reload is needed. Status filter tabs and the customer's size, note and vendor are shown on each row.
- **Notifications.** Every admin, the product's vendor and the customer get an in-app notification.
- **Pre-order rule.** Products marked `pre-order`, and in-stock products whose quantity has reached 0, can be pre-ordered. Previously a product marked pre-order but with a stock quantity above 0 was refused.
- **Delivery tracking.** New `pre_order_history` table. The customer sees a dated timeline and the expected delivery date in My Account → Pre-orders, and can cancel a request while it is still reserved.
- **Vendors.** The vendor dashboard lists pre-orders for the vendor's own products. Vendors can set the date and status for their own requests only.
- **Date fix.** Expected dates were shown one day early after saving in UTC+ time zones (Pakistan, Bangladesh, Malaysia). DATE columns are now returned as `YYYY-MM-DD`.

### AI recommendations and smart search — added and upgraded
- **Hybrid recommender.** TF-IDF content similarity + item-item collaborative filtering + popularity. Every pick carries an explainable reason.
- **Where it appears.** Home ("AI Recommended for You", including guests from browsing history), Product ("You may also like", "Customers who viewed this also viewed"), Cart ("Complete the look") and Admin → Insights (AI engine panel).
- **Smart search.** Natural-language price and stock phrases, synonyms and transliterations, typo correction, prefix completion and relevance ranking in the search dropdown and on the shop page.
- **Explanation.** `docs/AI_RECOMMENDATIONS.md` explains the method for the report and viva.

### PayPal test mode and payment ledger — added
- **Checkout.** Customers can check out with a dummy PayPal ID through "Pay with PayPal (test mode)". No PayPal account, password or money is involved. The cart validation, stock reduction, order creation and notifications are all real.
- **Admin Studio → Payments.** A new merchant ledger lists every payment: PayPal ID, transaction ID, mode (TEST, Sandbox or Live) and amount, with Test and PayPal balances. It checks for new payments every 20 seconds and shows a notice. Orders and revenue show TEST labels.
- **Safety.** Test mode is always off with NODE_ENV=production or PAYPAL_MODE=live. It is controlled by `PAYMENT_TEST_MODE` in `backend/.env`.
- **New table.** `payment_transactions` (migration v5) is also created automatically at API start-up.

### PayPal capture defect — fixed
- The paid-order step read the checkout session without `paypal_order_id` and `amount_usd`. Its match check therefore always failed after PayPal captured the money, which would have triggered an automatic refund and created no order. This is now fixed and verified with a simulated verified capture.
- Checkout expiry is now compared inside MySQL, so database/Node.js time-zone differences cannot expire every checkout.

### Other
- Shop filters now follow the URL when the menu is used on the shop page.
- Card buttons show success and error messages.
- On phone screens the header no longer causes sideways scrolling, and the mobile menu has Pre-order, My pre-orders, Messages and Logout.
- Migrations v2–v6 are included in `npm run db:migrate`. The API also creates newer feature tables automatically at start-up; migrations are non-destructive, but always back up the database first.
- Documentation updated: README, requirement matrix, testing checklist and this file. The report Chapters 5–6 were also updated to describe the new behaviour and test results.

## Tests completed (Linux: Node.js 22, MySQL 8.0.46, headless Chrome)
- Backend syntax checks, 10/10 unit tests and the frontend production build: PASS.
- Fresh database set-up and the automatic upgrade of an existing database: PASS.
- Original bug reproduced, then the fixed flow passed end to end: customer → product page → request saved → visible in the already-open Admin Studio within 20 s → admin date/status update → customer timeline and notifications. Vendor isolation was also checked.
- AI recommendations, smart search and the admin AI panel were checked in the browser.
- All storefront pages loaded with no JavaScript errors. Role, validation, chat, wishlist and currency regression checks passed.

## Still to do on the developer's machine
1. Back up the database, then run `npm run db:migrate` in `backend` (or just start the API; the new table is created automatically).
2. Run `npm install` in both folders, start both servers and repeat `TESTING_CHECKLIST.md` section B. Take screenshots for the report.
3. For demonstrations, use test mode: leave the PayPal keys empty and pay with a dummy PayPal ID. To test real PayPal, add Sandbox credentials and run B13–B16. Real PayPal is not tested because no credentials were supplied.
4. Confirm the JWT vs Firebase wording (NF4) with the supervisor.

## Submission and production cautions
- `.env` files are not included in the ZIP. Copy your existing `backend/.env` and `frontend/.env` into the new folders.
- Change all seeded demo passwords, and rotate any database password or JWT secret that was in earlier ZIP files.
- Currency rates are fixed reference values. Offline mode is read-only. Chat, notifications and tracking use polling, not WebSockets.
- Do not enable PayPal Live until Sandbox tests pass and the site is deployed with HTTPS.

## UAT survey (added in this handover update)

- Added the anonymous customer-facing questionnaire at `/uat-survey`.
- Added server-side validation and rate limiting for anonymous submissions.
- Added MySQL table `uat_survey_responses` through migration v6 and startup schema creation.
- Added Admin Studio → Reports → UAT Survey with response count, task outcome counts, Likert averages and CSV export.
- Added an editable Word questionnaire and a collection guide in `docs/`.
- **Not yet completed:** collect 30–50 genuine responses, analyse the exported CSV and insert the actual results into the approved project report. No respondent results are included or invented in this package.
- **Verification note for this update:** backend JavaScript syntax checks and all 14 backend unit tests passed in the available environment (10 existing tests plus 4 UAT validation tests). The 42 frontend JavaScript/JSX files also passed a TypeScript parser syntax check. The frontend production build could not be rerun here because dependency installation timed out and Vite was unavailable; repeat `npm install` and `npm run build` on the target Windows machine.


## Vendor Studio redesign — 14 December 2026

- Replaced the basic vendor page with a Riwaayat-styled partner workspace using the existing burgundy, antique-gold and warm-ivory design language.
- Added a desktop sidebar and compact mobile navigation, workspace header, welcome panel, summary metrics, inventory snapshot, product editor, searchable/filterable product table, pre-order management table, order status controls, loading state, alerts and empty states.
- Vendor routes now use the same full-width dashboard shell as Admin Studio, without the public storefront navigation and footer.
- Kept existing vendor API operations and role checks. Improved dashboard loading so the optional pre-order request fetch is awaited and settled with the other dashboard data; made product-size editing resilient to malformed JSON; added accessible labels to icon-only mobile navigation and robust date-input formatting.

## Verification performed for the 14 December update

- `node --test` in `backend`: **14 passed, 0 failed** (smart search, TF-IDF and UAT validation tests).
- `node --check` across backend JavaScript files: **passed**.
- TypeScript parser syntax check across **42 frontend JS/JSX files**: **0 syntax errors**.
- PostCSS parse of `main.css`, `admin.css` and `vendor.css`: **passed**.
- Static relative-import scan: **0 missing imports**.
- Vendor dashboard CSS preview at 1440 px desktop and 390 px mobile widths: **no horizontal page overflow**. This preview validates the CSS layout only; it is not a live React end-to-end run.
- **Not verified in this environment:** Vite production build, live React browser interactions, live backend API, MySQL migration/submission, PayPal Sandbox/Live. `npm ci` timed out because `registry.npmjs.org` could not be resolved; there was no configured `.env` or running MySQL service. See `TESTING_CHECKLIST.md` rows A19–A25 and B33.
- The vendor UI's interactive flows must be repeated on the target machine using a real vendor test account before submission. The existing backend unit tests do not test those browser interactions.
