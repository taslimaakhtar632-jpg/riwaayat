# Riwaayat — Current Test Report (14 December 2026)

## Update scope

This report covers the vendor dashboard visual redesign and the checks run against the current UAT-updated package. The earlier baseline browser/database results are retained in `TESTING_CHECKLIST.md` and `FINAL_HANDOVER_STATUS.md` as historical test evidence; they are not represented as tests re-run on this update.

## Changes made

- Rebuilt `/vendor/dashboard` as a premium Riwaayat Vendor Studio using the existing burgundy, antique-gold and warm-ivory visual identity.
- Added responsive sidebar navigation, workspace header, summary cards, inventory snapshot, product editor, product search/filter, pre-order controls, order status controls, loading/error/empty states and a custom footer.
- Hid the public storefront header/footer on vendor routes, matching the admin dashboard shell.
- Preserved existing API endpoints and backend vendor permission checks.
- Improved dashboard data loading, malformed product-size handling, date input formatting and accessible labels for mobile icon navigation.

## Checks that passed

| Check | Result |
|---|---|
| Backend automated tests (`node --test`) | 14 passed, 0 failed |
| Backend JavaScript syntax (`node --check`) | Passed for all backend `.js` files |
| Frontend JS/JSX syntax | 42 files parsed; 0 syntax diagnostics |
| CSS syntax | `main.css`, `admin.css`, `vendor.css` parsed successfully |
| Relative frontend imports | 0 missing local imports |
| Vendor CSS desktop/mobile preview | 1440 px and 390 px; no horizontal document overflow |

## Checks blocked or still pending

| Check | Status | Reason / next action |
|---|---|---|
| Vite production build | Not verified | `npm ci` timed out; this environment could not resolve `registry.npmjs.org`. Run `npm ci` then `npm run build` on a machine with npm registry access. |
| Live React browser end-to-end | Pending | Dependencies could not be installed. Run the vendor workflow in a real browser after installing packages. |
| Live backend API | Not run | Backend dependencies are not installed in this environment. |
| MySQL schema/migration and data persistence | Not run | No running MySQL service or configured `.env` credentials were supplied. |
| PayPal Sandbox/Live | Not run | Requires valid Sandbox credentials; do not test Live payments during UAT. |
| Vendor dashboard functional regression | Pending | Complete checklist B33 with a vendor account, including product CRUD, filtering, pre-order updates, order status and permission isolation. |
| UAT respondent collection | Pending | Collect 30–50 genuine respondents; do not invent or simulate research results. |

## Commands for the developer's machine

Frontend:

```powershell
cd Newwebrontend
npm ci
npm run build
npm run dev
```

Backend (after copying `.env.example` to `.env` and configuring a local MySQL database and JWT secret):

```powershell
cd Newwebackend
npm ci
npm test
npm run db:migrate
npm run dev
```

Then execute `TESTING_CHECKLIST.md` B01–B33 with customer, vendor and admin test accounts. Use only PayPal test mode or Sandbox for UAT. Back up any existing database before migrations.
