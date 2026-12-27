# Handoff: where the work stands

Last updated: 27 Dec 2026. Read this first when you continue.

## Done (checkpoint 1)

Backend (`backend/src/modules`), all with tests (60/60 passing):

| Module | What it does |
| --- | --- |
| `orders.ts` | An MR places an order for an approved doctor of their own. Prices and GST come from Product, never from the browser. Admin confirms (stock checked), dispatches (stock taken from the batch that expires first, never expired stock; batches recorded per line), marks delivered, or cancels (only before dispatch and only with no payment). Optimistic lock with `version`, repeat-safe with `requestId`. |
| `orders.ts` (payments) | `payments.manage` records payments. More than the amount due is refused. A correction (negative amount) needs `orders.manage` and a note. `/api/payments` lists payments with a total. |
| `attendance.ts` | Start and end of day with location, one row per person per day. Supervisors see one day with the list of who has not started. |
| `tasks.ts` | Admin gives tasks to anyone, Team Leader only to their team. Only the assignee completes; only the giver (or `tasks.manage`) cancels. |
| `targets.ts` | Monthly targets for visits and order value. Progress is counted from visits and non-cancelled orders. |
| `reports.ts` | Summary (totals, per-day series, per-employee table, top products) and CSV downloads for orders, payments, visits and attendance (Excel-safe). |
| `website.ts` | Admin edits the public website: products, offers, contact, cart and GST settings, announcement lines, images (JPEG, PNG or WebP up to 2 MB). Public read-only `GET /api/public/site` and `/api/public/media/:id` with CORS `*`. |

Database: migration `20261223033622_orders_field_website`. Seed adds the new default permissions for new roles and the website content as it was launched. It never overwrites roles or website content that already exist.

Frontend (`frontend/src`):

- `components/AppShell.tsx` has a grouped, collapsible sidebar: Overview, Field work, Sales, Inventory, Website, People. On phones there are 4 bottom tabs, and Menu shows the same groups.
- New pages: Orders (list, new order, detail), Payments, Attendance, Tasks, Targets, Reports, Website (web products, offers, contact and banners, images).
- The MR dashboard shows a "Start my day" card.

Public website (repo Charak-ayurveda, commit `efd6289`):

- `src/lib/cms.js` reads `/api/public/site` before the first render.
- It is off until `VITE_CMS_URL` is set in Vercel.

## Done (checkpoint 2, 27 Dec 2026): invoices, order changes, role colours

Client answers this round: GST is charged to the doctor, a GST invoice is needed, orders must be editable in the MVP, the MR (own orders) and Admin mark orders delivered (delivery boy stays view-only for now), business email is official@ayurvedacharak.com, MRPs are Capsule 3999, Powder 2999, Oil 1999, Majun 2999.

Backend (62/62 tests passing):

| Where | What |
| --- | --- |
| `modules/invoices.ts` | Company details for invoices (`GET/PUT /api/invoices/business`, stored as SiteSetting `business`). `POST /api/invoices/order/:id` makes a GST invoice once the order is dispatched or delivered: one number per order, never reused, `CA/2026-27/0001` from an atomic per-financial-year counter (`invoice_counters`). Seller details are copied into the invoice so later edits do not change old bills. Same state as the seller's GSTIN gives CGST + SGST, another state gives IGST. `GET /api/invoices/order/:id` returns the lines, tax split and amount in words. |
| `lib/gst.ts` | GST state codes, GSTIN check, financial year, rupees in words (Indian system). |
| `orders.ts` | `PUT /api/orders/:id` changes the packs: the MR or the office while Placed, only the office once Confirmed (stock checked again), never after dispatch or an invoice, and never below what is already paid. Prices are taken again from today's price list. The MR may now mark their own dispatched order delivered. HSN is copied to order lines. |
| `website.ts` | `GET /api/public/site` also returns `business` (registered name, GSTIN, Udyam only, no bank details). |

Migration: `20261227163919_invoices_order_edit`.

Frontend: invoice settings page (Sales → Invoice settings), "Make GST invoice" on the order page, printable invoice at `/orders/:id/invoice` (Print / Save as PDF through the browser), "Change order" screen, icons on order actions. The app frame takes the role's colour: Admin charcoal, MR forest green, Team Leader navy, other staff teal, with a role chip. Cards are softer (`.card` in `index.css`: rounded corners and a light shadow).

Website (repo Charak-ayurveda): Oil and Majun pack photos and details from the client, official@ayurvedacharak.com, a GSTIN / MSME line in the footer once the numbers are filled in (`src/data/site.js` → `legal`, or the app's Invoice settings), and a "Staff login" footer link that shows only when `VITE_STAFF_URL` is set.

**Certificates received (27 Dec 2026),** kept outside the repos in `DesktopCharak-docs`: GST REG-06, Udyam, a supplier invoice (Blair Remedies) and a Jeevak Retail authorisation. Charak Ayurveda is a **proprietorship of Vinita Sharma**, GSTIN `07SXUPS2981B1ZI` (Delhi), Udyam `UDYAM-DL-11-0168179` (Micro). The seed now adds these seller details (setting `business`, without bank details), and the website shows the GSTIN and Udyam number in the footer.

Still to come from the client: which bank account and UPI ID to print on invoices, HSN codes for the four products (the supplier bills similar Ayurvedic medicines under 3004 at 5%; confirm with their CA), real offer prices, and the answers for the Terms, Shipping and Returns pages. The Docker demo database still holds one invoice made with the earlier sample seller details; start from a fresh volume (`docker compose down -v`) before a real demo.

## Client trial online (28 Dec 2026)

Free hosting, set up as in `FREE_HOSTING.md` and checked end to end:

- App: https://charak-app.vercel.app (Vercel project `charak-app`, root `frontend`). `/api` goes to Render.
- API: https://charak-ayurveda-api.onrender.com (Render free, Docker, root `backend`, `DEMO_DATA=1`). The name `charak-api` was taken.
- Database: Neon free, Singapore.
- Website preview linked to the admin panel: https://charakayurvedademo-git-demo-rohit-masus-projects.vercel.app (website repo, branch `demo`; `VITE_CMS_URL` and `VITE_STAFF_URL` set for Preview only; Vercel Authentication off). ayurvedacharak.com is not linked.
- To update the preview after website changes on `main`: `git push origin main:demo`.
- Before go-live: paid server, fresh database without demo data, real passwords, reset the Neon password (it was shared in a chat).

## Assumptions to confirm with the client (PENDING CLIENT CONFIRMATION)

| ID | Assumption |
| --- | --- |
| ASM-22 | The price to the doctor (Product.price) excludes GST. GST is added per product from Product.gstRate and rounded per line. |
| ASM-23 | Stock leaves at dispatch, not at order or confirmation. |
| ASM-24 | An MR can cancel only their own order that is still Placed. Admin can cancel up to Confirmed. Nobody can cancel once there is a payment. |
| ASM-25 | Overpayment is refused. A credit or advance needs a client rule first. |
| ASM-26 | A Team Leader sees team orders and targets without rupee amounts (follows DEC-020). |
| ASM-27 | Attendance needs a location at start and end. There is no auto-end at midnight; an unended day shows "Not ended". |
| ASM-28 | Targets are set only by Admin (`targets.manage`). A Team Leader views them. |
| ASM-29 | Website prices are MRPs and include GST. Offer prices are still demo values. |
| ASM-30 | An invoice is made by the office once the order is dispatched; after that the order cannot be changed. A credit note flow for returns is not built. |
| ASM-31 | The place of supply is the doctor's state; the office picks it (it follows the buyer GSTIN when one is entered). |
| ASM-32 | Changing an order re-prices it at today's price list. |

Copy these into `DECISIONS.md` when they are confirmed.

## Docker (added 27 Dec 2026)

- `docker-compose.yml` runs three containers: `db` (Postgres 17), `api` and `web` (nginx serving the app and passing `/api` to the API).
- At start-up the API runs migrations and the seed, and adds demo data when `DEMO_DATA=1`.
- The start-up steps were checked without Docker on a fresh database: migrations, seed, demo data (added once only), compiled server, login and orders.
- The images and the nginx config have **not** been run yet, because Docker was not installed on the development machine. Run `docker compose up --build` once and fix anything it reports.

## Hosting plan (suggested)

1. Get an Ubuntu VPS with at least 2 GB of RAM. Any provider works, for example Hostinger KVM.
2. Install Docker, clone this repo and copy `.env.docker.example` to `.env`. Set real values: `DB_PASSWORD`, `ADMIN_PASSWORD`, `DEMO_DATA=0`, `NODE_ENV=production` and `APP_ORIGIN=https://app.ayurvedacharak.com`.
3. Point `app.ayurvedacharak.com` to the server. Put Caddy (free, automatic HTTPS) in front of the `web` container. This is still to be added to the compose file.
4. Back up every night: `pg_dump` of the database and the `uploads` volume.
5. In Vercel, set `VITE_CMS_URL=https://app.ayurvedacharak.com` and redeploy the website.

## Next steps, in order

1. **Fill in the real company details** from the GST and MSME certificates (Invoice settings in the app, and `legal` in the website's `src/data/site.js`), and the HSN codes of the products.
2. **Website go-live of the CMS.** Host the backend (VPS recommended). Set `VITE_CMS_URL=https://<app domain>` and `VITE_STAFF_URL=https://<app domain>` in Vercel and redeploy the website. This also gives the client a remote demo of the admin and MR screens.
2. **Docs.** Add the new endpoints to `API_CONTRACT.md` and the new modules to `README.md` and `REQUIREMENTS.md` (status column).
3. **Roles screen.** Check that the new permissions show with good descriptions on the Roles page (they come from `backend/src/permissions.ts`).
4. **Polish.**
   - Mobile check of every new page at 360 px.
   - Code-split the frontend bundle (512 kB warning).
   - A delivery-boy flow later (postponed by the client; delivery staff are view-only for now).
5. **Hosting and deploy.**
   - Production `.env`.
   - Backups of the database and `UPLOAD_DIR` (it now also holds `site/` images).
   - HTTPS.
   - `APP_ORIGIN`.

## Running it locally (WSL)

```bash
# Postgres (no sudo needed): ~/pgdev, port 5432, user charak / charak-dev
cd ~/pgdev && node start.mjs &
cd ~/charak-app/backend && npm run dev        # API on :4000
cd ~/charak-app/frontend && npm run dev       # app on :5173
cd ~/charak-app/backend && npm test           # uses charak_test
```

The dev database has demo data: users `admin`, `ravi` (MR), `amit` (MR) and `sunita` (TL), all with the password `Demo@2026pass`. This is the dev database only; never use these accounts in production.
