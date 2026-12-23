# Handoff: where the work stands

Last updated: 23 Dec 2026. Read this first when you continue.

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

Copy these into `DECISIONS.md` when they are confirmed.

## Next steps, in order

1. **Website go-live of the CMS.** Host the backend (VPS recommended). Set `VITE_CMS_URL=https://<app domain>` in Vercel and redeploy the website. Upload the Oil and Majun photos under Website → Images, then choose them in Web products.
2. **Docs.** Add the new endpoints to `API_CONTRACT.md` and the new modules to `README.md` and `REQUIREMENTS.md` (status column).
3. **Roles screen.** Check that the new permissions show with good descriptions on the Roles page (they come from `backend/src/permissions.ts`).
4. **Polish.**
   - Mobile check of every new page at 360 px.
   - Code-split the frontend bundle (512 kB warning).
   - A delivery-boy flow, if the client wants delivery staff to mark orders delivered (needs a permission and a rule).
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
