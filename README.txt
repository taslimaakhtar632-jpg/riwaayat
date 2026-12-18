RIWAAYAT E-COMMERCE PLATFORM, VERSION 2 (December 2026)

Full instructions are in README.md.

QUICK START (Windows, two terminals)
1. backend:  copy .env.example to .env and fill in your MySQL password and JWT secret
             npm install
             npm run db:migrate      (existing database: safe, adds the pre-order history table)
             npm run dev
2. frontend: copy .env.example to .env
             npm install
             npm run dev
3. Open http://localhost:5173 (store), http://localhost:5173/admin/dashboard (admin) or http://localhost:5173/vendor/dashboard (vendor).

NEW DATABASE ONLY: npm run db:init, then db:migrate, then db:seed
(db:init DELETES the riwaayat database. Never run it on data you want to keep.)

WHAT CHANGED IN VERSION 2: see "What is new in version 2" in README.md.
AI ENGINE EXPLAINED: docs/AI_RECOMMENDATIONS.md
TEST RESULTS: TESTING_CHECKLIST.md
