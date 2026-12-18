> **Latest operational upgrade:** See [OPERATIONS_UPGRADE.md](OPERATIONS_UPGRADE.md) for Windows upgrade, portal repair, installment checkout, reporting, email/Tawk.to setup and test checklist.

# Riwaayat — E-commerce Project Handover

Riwaayat is a full-stack fashion marketplace for Pakistani clothing and Bangladeshi Jamdani products. The project contains a React/Vite storefront, a Node.js/Express REST API, a MySQL 8 database, customer/vendor/admin roles, product discovery, cart and checkout, PayPal Checkout integration, pre-orders, order tracking, notifications, messaging, currency display, content-based recommendations and management dashboards.

## 1. Technology stack

- Frontend: React 18, Vite 5, React Router and Axios.
- Backend: Node.js, Express, JWT, bcrypt and the PayPal Checkout Server SDK.
- Database: MySQL 8 with parameterised SQL through `mysql2`.
- AI recommendations and smart search: a hybrid recommender (TF-IDF content similarity, item-item collaborative filtering and popularity) with explainable reasons, plus natural-language search with synonyms and typo correction. See [`docs/AI_RECOMMENDATIONS.md`](docs/AI_RECOMMENDATIONS.md).

## What is new in version 2 (December 2026)

- **Pre-order bug fixed.** The "Pre-order" button on product cards used to call the normal add-to-cart API. The server correctly refused pre-order items, but the browser silently ignored the error, so nothing was saved and nothing reached Admin Studio. The button now opens the product page, where the customer confirms size, quantity and an optional note. The request is saved and appears in Admin Studio straight away.
- **Pre-order tracking.** Every status and date change is recorded in a new `pre_order_history` table. The customer sees a timeline (Reserved → In production → Ready to ship → Shipped) with the expected delivery date in **My Account → Pre-orders**. The customer can also cancel a request while it is still "Reserved".
- **Admin and vendor visibility.** The admin and the product's vendor are both notified of each new pre-order. Admin Studio shows a badge with new requests, a pre-order panel on the Overview page and status filter tabs, and checks for new requests every 20 seconds without a page reload. Vendors see and manage pre-orders for their own products in the vendor dashboard.
- **Date fix.** Expected-delivery dates no longer shift by one day in time zones east of UTC, such as Pakistan, Bangladesh and Malaysia. DATE columns are now returned as `YYYY-MM-DD`.
- **AI recommendations.** Hybrid recommender with a reason on every pick. It runs on the home page ("AI Recommended for You", also for guests based on browsing), the product page ("You may also like", "Customers who viewed this also viewed"), the cart ("Complete the look") and in a new Admin → Insights panel.
- **Smart search.** Understands "red jamdani under 300", "pre-order bridal", "cheap kurta", synonyms such as sari/saree and shaadi/bridal, typos such as jamdany → jamdani, and prefixes. Shop search results are sorted by relevance ("Best match (AI)").
- **PayPal test mode (dummy PayPal).** Customers can check out with a dummy PayPal ID such as `test-buyer@example.com`. No PayPal account, password or money is involved. Everything else is real: the cart is priced on the server, stock is reduced, the paid order is created, and the payment appears in the new **Admin Studio → Payments** page with a "TEST" label and a running test balance. The admin also gets a notification. Test mode switches on automatically in development until real PayPal keys are added, and it is always off in production or with `PAYPAL_MODE=live`.
- **PayPal capture bug fixed.** After PayPal captured a payment, the order-creation step read the checkout session without its PayPal order ID and amount, so its own safety check always failed. With real Sandbox or Live keys, every payment would have been automatically refunded and no order created. This is now fixed and the path has been checked. Checkout expiry is also now compared inside MySQL, so a time-zone difference between the database and Node.js can no longer expire every checkout.
- **Smaller fixes.** Clicking "Pre-order" in the menu while already on the shop page now updates the filter. Card buttons now show success and error messages. Admin and vendor accounts that open a pre-order product see guidance instead of an error. On phone screens the header no longer makes the page scroll sideways: search moves to its own row, and Messages, Pre-orders and Logout are in the ☰ menu.

## 2. Windows development setup

Use two terminal windows. The commands below assume the project is extracted to `E:\projects\Newweb`.

### A. Configure the backend

1. Copy `backend/.env.example` to `backend/.env`.
2. Enter your local MySQL username/password and database name.
3. Set `JWT_SECRET` to a private random value of at least 32 characters.
4. For payment testing, create a PayPal Sandbox REST app and set `PAYPAL_MODE=sandbox`, `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET`.
5. Do not share `.env` files or commit them to source control.

From Command Prompt or PowerShell:

```powershell
cd E:\projects\Newweb\backend
npm install
```

### B. Prepare the database

For an existing Riwaayat database, back it up and run the non-destructive migrations v2–v6:

```powershell
npm run db:migrate
```

The migrations add notifications/messaging/behaviour tracking (v2), phone authentication and secure PayPal checkout sessions (v3), pre-order history (v4), the payment ledger (v5) and anonymous UAT survey responses (v6). These migrations are designed to be re-runnable and non-destructive; the API also creates the newer feature tables automatically at startup. Back up the database before applying any migration.

For a completely new development database only:

```powershell
npm run db:init
npm run db:migrate
npm run db:seed
```

**Warning:** `npm run db:init` runs `DROP DATABASE IF EXISTS riwaayat` through `schema.sql`. It destroys the existing Riwaayat database. Never run it against client data or a database that must be retained. `npm run db:seed` is intended only for an empty database.

### C. Configure and start the frontend

1. Copy `frontend/.env.example` to `frontend/.env`.
2. Set `VITE_API_URL=http://localhost:4000/api`.
3. Set `VITE_PAYPAL_CLIENT_ID` to the same Sandbox Client ID used in `backend/.env`.

```powershell
cd E:\projects\Newweb\frontend
npm install
npm run dev
```

Start the backend in its own terminal and keep both terminals open:

```powershell
cd E:\projects\Newweb\backend
npm run dev
```

Open:

- Storefront: http://localhost:5173/
- Admin Studio: http://localhost:5173/admin/dashboard
- Vendor workspace: http://localhost:5173/vendor/dashboard
- API health: http://localhost:4000/api/health

The example backend configuration permits both ports 5173 and 5174. If Vite selects another port, add that exact origin to `CORS_ORIGIN` in `backend/.env` and restart the backend. Do not start duplicate servers on the same ports.

## 3. Seeded development accounts

Only available after loading `seed.sql` into a fresh database. These are development credentials, not production credentials:

| Role | Email | Password |
|---|---|---|
| Administrator | admin@riwaayat.com | Admin@123 |
| Demo customer | demo@riwaayat.com | Admin@123 |
| Lahore vendor | lahore@riwaayat.com | Admin@123 |
| Karachi vendor | karachi@riwaayat.com | Admin@123 |
| Sonargaon vendor | sonargaon@riwaayat.com | Admin@123 |
| Dhaka vendor | dhaka@riwaayat.com | Admin@123 |

Change all seeded passwords before any external demonstration or deployment. Public registration creates customer accounts only. Vendor and administrator accounts must be provisioned by an administrator.

## 4. Payment configuration and safety

### Test mode: dummy PayPal for demonstrations

No PayPal account is needed. With no PayPal keys in `backend/.env` (and `NODE_ENV=development`), the checkout shows **"Pay with PayPal (test mode)"**:

1. The customer fills in the shipping address and clicks **Pay with PayPal (test mode)**.
2. A dialog marked "TEST MODE · SIMULATED PAYPAL" asks for a **dummy PayPal ID**. Any made-up email works, such as `test-buyer@example.com`. No password is requested.
3. **Approve & pay** creates a real order: stock goes down, the cart is emptied, the customer is notified, and the confirmation shows a `TESTCAP-…` transaction ID.
4. The payment appears in **Admin Studio → Payments** within 20 seconds. That page shows the PayPal ID that paid, the transaction ID, the amount and a TEST label, plus the "Test balance" total. Orders and revenue also show the TEST label.

Control it with `PAYMENT_TEST_MODE` in `backend/.env`. Leave it empty for automatic (on until PayPal keys are added), set `true` to keep it on next to Sandbox, or `false` to switch it off. **It is always off when `NODE_ENV=production` or `PAYPAL_MODE=live`**, so it cannot accept fake payments on a live shop. Test payments are stored in `payment_transactions` with `mode = 'test'`, and test orders have a `paypal_order_id` starting with `TEST-`.

### Real PayPal Checkout (Sandbox or Live)

A real paid order is created only after the backend:

1. Retrieves the signed-in customer's cart from MySQL.
2. Validates active products and available stock.
3. Calculates the payable USD amount on the server.
4. Creates a PayPal order bound to the customer and a unique checkout invoice/session.
5. Retrieves and verifies the PayPal order, invoice, customer identifier, currency and amount.
6. Captures the payment and verifies a completed capture for the expected USD amount.
7. Creates the local order in a database transaction and decrements stock only when enough stock remains.

If stock becomes unavailable after capture, the backend attempts a full PayPal refund. If the refund cannot be confirmed, the checkout session is marked `refund_pending` for support review. Repeated capture requests for a completed checkout return the existing order rather than creating another one.

Use PayPal Sandbox buyer accounts for testing. Sandbox uses test funds; it is not a real-money transaction. Do not set `PAYPAL_MODE=live` until the client has supplied approved live credentials and Sandbox tests have passed. Live payment acceptance also requires a public HTTPS deployment and production operations review.

For the client credential handover, see [`docs/PAYPAL_CLIENT_SETUP.md`](docs/PAYPAL_CLIENT_SETUP.md). Both the Client ID and backend-only Client Secret are required; the client can add them later without changing application code.

## 5. Feature notes

- **Registration/login:** customers can register and sign in using an email address or phone number. JWT authentication and role checks protect API operations. A unique phone index and nullable email column are applied by migration v3.
- **Catalogue:** Pakistani and Jamdani products, search suggestions, collection/subcategory/fabric/size/stock/price filters and sorting.
- **Cart:** server-side stock validation; pre-order products are not placed in the normal cart.
- **Pre-orders:** products marked `pre-order`, and in-stock products whose quantity has reached 0, can be pre-ordered. The flow is: product card "Pre-order now" → product page → choose size, quantity and an optional note → **Confirm pre-order**. The request is saved with status `reserved`, and the vendor, every admin and the customer get an in-app notification. In Admin Studio → Pre-orders (or the vendor dashboard for the vendor's own products), staff set the expected delivery date and move the status through reserved → in-production → ready → converted (shipped), or cancelled. The customer follows a dated timeline in My Account → Pre-orders. Pre-orders are placed from customer accounts. Admin and vendor accounts manage them but cannot place them.
- **Tracking/notifications/chat:** status history and polling-based refresh. Tracking refreshes every 15 seconds, chat every 5 seconds, and notification alerts every 30 seconds while pages are open. These are near-real-time polling updates, not WebSocket push events.
- **Multi-currency:** the storefront displays converted reference prices in supported currencies. Current conversion rates are fixed reference values, not live financial-market rates. PayPal checkout is charged in USD.
- **AI recommendations and smart search:** hybrid recommender = 0.60 × TF-IDF content similarity + 0.30 × item-item collaborative filtering (purchase 3, pre-order 3, wishlist 2, cart 1.5, view 1) + 0.10 × popularity. Every pick shows a reason. Smart search reads price and stock phrases, synonyms and transliterations, corrects typos and ranks by relevance. This is an explainable classical ML approach, not a deep-learning model, and it needs no paid API. Full details: [`docs/AI_RECOMMENDATIONS.md`](docs/AI_RECOMMENDATIONS.md).
- **Offline support:** the production service worker caches the app shell and same-origin static resources; previously fetched catalogue responses are stored locally. Browsing cached catalogue data is read-only offline. Login, cart changes, messaging, order tracking refresh and checkout require a connection.
- **Vendor workspace:** vendors can add, edit and archive their own products, view vendor-related orders and update fulfilment status only for orders containing exclusively their own products. The Vendor Studio now uses the responsive Riwaayat burgundy/ivory/gold dashboard design, with inventory metrics, searchable catalogue, pre-order management and order controls.
- **Vendor pre-orders:** vendors see pre-order requests for their own products and can set dates and statuses for them. They cannot change other vendors' requests.
- **Admin workspace:** administrators manage products, customers, vendors, pre-orders, orders and insights, including the AI engine panel. Archiving a product can be undone. Permanent deletion is blocked when purchase or pre-order history references the product.

## 6. Tests and known verification limits

Run backend unit tests (14 tests: TF-IDF/cosine similarity, smart search and anonymous UAT survey validation):

```powershell
cd E:\projects\Newweb\backend
npm test
```

Check the production frontend bundle:

```powershell
cd E:\projects\Newweb\frontend
npm run build
```

**Historical baseline verification (3 December 2026):** the earlier version 2 baseline passed its Linux/MySQL/headless-Chrome tests recorded in `TESTING_CHECKLIST.md`. Those results are retained as historical evidence and should not be read as a live retest of the 14 December update.

**Current update verification (14 December 2026):**
- `npm test` / `node --test`: 14 passed, 0 failed.
- Backend JavaScript syntax: passed.
- 42 frontend JavaScript/JSX files parsed with 0 syntax errors; relative import scan found no missing local imports.
- `main.css`, `admin.css` and `vendor.css` parsed successfully.
- Vendor Studio CSS preview at desktop (1440 px) and mobile (390 px) showed no horizontal page overflow. This was a static CSS preview, not a live React browser test.
- **Production build and live integration are not verified for this update.** `npm ci` timed out because the environment could not resolve `registry.npmjs.org`; no live MySQL service or project `.env` credentials were available. Run `npm ci` and `npm run build` on the target machine, then complete the functional checklist B01–B33.

See [`docs/TEST_RESULTS_2026-12-14.md`](docs/TEST_RESULTS_2026-12-14.md) for the current test report and `TESTING_CHECKLIST.md` for the full manual test plan. The UAT survey still requires 30–50 genuine respondents before actual results can be reported.

## 7. Before client production deployment

- Run all manual tests in `TESTING_CHECKLIST.md` using separate customer, vendor and administrator accounts.
- Complete PayPal Sandbox approval, capture, cancellation and duplicate-capture tests.
- Run a fresh online `npm audit` in both backend and frontend and resolve applicable vulnerabilities.
- Deploy with HTTPS, production secrets, restricted database access, automated backups, logging/monitoring and a production image-storage strategy.
- Change seeded credentials and rotate any credentials previously included in an old development ZIP.
- Confirm the final report structure and authentication-provider wording with the project supervisor. The requirement sheet mentions JWT authentication in its functional requirements but Firebase Authentication in a non-functional requirement; this implementation follows the explicit JWT functional requirement and does not integrate Firebase Authentication.
