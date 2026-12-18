# Riwaayat V4 — Commerce & Operations Upgrade

## Upgrade your existing working V3 database (Windows)
1. Stop the backend and frontend (Ctrl+C). Back up the existing project and MySQL database. For example, from CMD:
   `"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" -u root -p --databases riwaayat > riwaayat-backup.sql`
2. Extract the new ZIP into a **different folder**. The project root is Newweb.
3. Copy your existing `backend/.env`, `frontend/.env` (if present), `backend/mysql-public-key.pem` (if used), and all existing `backend/uploads/` into the corresponding new folders. Do not share these configuration files or passwords. The trusted MySQL public key is machine-specific.
4. From the new project's backend folder, run each line separately:
   ```cmd
   npm ci
   npm run db:migrate
   npm test
   npm run dev
   ```
   Migration v8 is additive, and should not erase customer records, orders, survey responses, or products. Do not run db:init or db:seed on an existing database: db:init drops the database by design. Existing active products remain active without review.
5. Open a second CMD in the new project's frontend folder:
   ```cmd
   npm ci
   npm run dev
   ```
6. Open http://localhost:5173 (or the printed frontend URL). Confirm backend health at http://localhost:4000/api/health.

For a **new empty database only**, initialize with `npm run db:init`, migrate, and seed before launching. For an existing database, skip both init and seed. Existing local MySQL authentication can use the copied trusted RSA key. If connecting to a remote MySQL server, use verified TLS rather than trust-on-first-use key retrieval.

## Feature map
- **Admin Overview:** daily, weekly, monthly, current year, selected year and custom inclusive dates; filter by vendor; paid orders, sold units, merchandise sales, new product counts, pre-order receipts, monthly breakdown and product ranking. Test, sandbox, live and unknown order revenue are separated; pre-order receipts are separate from order totals. Paid sales by order placement dates; only paid orders, excluding shipping. Product sales list is capped at 100, totals encompass all matching rows. Product ownership reflects the current catalogue's vendor assignment.
- **Vendor Overview:** identical date and year reporting, scoped to the authenticated vendor only. The vendor parameter cannot override the scope.
- **Admin Orders:** search by order/customer/tracking information; filter date, checkout payment and fulfilment status across matching database rows; displays latest 500 matches. Vendor orders show a tracking/carrier input and status update; multi-vendor order fulfilment remains administrator-controlled.
- **Vendor Products:** upload a JPG, PNG or WebP up to 5 MB, set product details and preview photo. New products and changes are submitted to admin and hidden until approved. Admin Products can filter by vendor and review status, approve or reject (with reason), or edit. Vendors see review decisions and reasons.
- **Customer:** Account → Orders shows the unique Riwaayat order/tracking ID linked to a private order-status/history page, plus a carrier ID when supplied by staff. Pre-order cards show PO IDs and progress, existing 50% deposit and remaining-balance mechanism is preserved. Tracking reflects manually updated fulfilment status, not live courier GPS or a courier API.
- **Notifications:** order and status changes, pre-order requests, ready status, installment captures, product submissions and review decisions create notifications and queue email when applicable. New published products trigger one notification for every active customer; marketing emails are sent to active customers with an email address who opted in (Account → Profile → Email me about new products). No duplicate new-product announcement when an already-published product is edited and reapproved.
- **Staff communication:** Concierge/Support allows admin and vendor private conversations and email notifications containing staff-to-staff messages with Reply-To. Staff can also open their email client through the contact button. Email replies remain in external mailboxes; inbound email synchronization is not configured.

## Enable real email
Use a Resend API key and verified sender domain in backend/.env:
```dotenv
RESEND_API_KEY=your_real_resend_key
EMAIL_FROM=Riwaayat <notifications@your-verified-domain.example>
PUBLIC_WEB_URL=http://localhost:5173
```
For deployment, use the real site URL instead of localhost so customers can open links. Restart backend. The background outbox runs every 60 seconds when configured; queued records persist and retry up to five attempts, while missing email or opt-out records are skipped. Do not expose API keys to frontend or include them in the ZIP. Configure actual registered inboxes for testing, not demo addresses. Production marketing should comply with applicable consent/unsubscribe requirements; opt-in is disabled by default. Real email delivery requires valid credentials and is not verified by automated tests. PayPal remains sandbox/test by default.

## Acceptance checklist (perform on your existing MySQL 8 environment)
- [ ] Back up DB, apply migration v8, confirm health database connected.
- [ ] Sign in as admin and vendor and compare identical custom date ranges; admin can switch vendors, vendor cannot request another vendor's records.
- [ ] Vendor uploads photo, creates product; confirm submitted product is visible only to staff, not public storefront.
- [ ] Admin rejects product and specifies reason; vendor sees rejected reason. Vendor edits and resubmits; admin approves, customer sees product and image.
- [ ] Customer A places a test order; admin and assigned vendor receive notification. Customer B cannot access A's tracking link.
- [ ] Admin/vendor marks single-vendor order ready, assigns carrier ID and ships; customer can click account tracking link and see updated status. Admin handles multi-vendor orders.
- [ ] Pre-order test deposit → production → ready → balance → converted; verify ready notification and balance remains blocked until ready.
- [ ] Two consenting customer test emails are registered: opt in one, leave other opted out. Publish a new product, confirm in-app announcement for both, email only to opt-in account.
- [ ] Verify staff chat and email Reply-To with registered inboxes; reply via email client (reply is not synced).
- [ ] Check original storefront, cart, wishlist, recommendation/search, UAT survey and existing database records.
- [ ] Gather genuine UAT responses (target 30–50) and export real results for AICTS; do not fabricate participants or ratings.

## Checks completed in this package
- Backend Node syntax check of JavaScript sources: passed.
- Backend automated suite: 28 passed, 0 failed; includes 4 historical date validation tests and 3 mocked product review tests.
- Frontend dependency installation and Vite production build: passed (137 modules).
- Live MySQL migration, end-to-end browser flows, payment provider and actual email delivery: **not verified in the packaging environment**; perform checklist above on the target machine.
