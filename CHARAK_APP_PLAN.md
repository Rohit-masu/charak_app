# Charak Ayurveda — Business App: Build Plan

> **Who this is for:** any developer or AI agent picking up the build. Read sections 1–5 once, then work through **Section 9 (Tasks)** in order. Tick boxes (`[x]`) as you finish, and write any decision you make in **Section 12 (Decision log)** so the next person knows.

**Source of scope:** `Charak_Ayurveda_Proposal_Without_Hosting_SanPuRo.docx` and `Charak_Ayurveda_Addons_and_Running_Costs_Guide.docx` (client documents, kept outside this repo). If this file and the proposal disagree, **the proposal wins** — it is what the client signed.

**Scope of this plan:** only the main app, meaning the Admin system, the MR system and reports. The landing page (website) is a separate project.

> **Framework rule:** this is a **plain React single-page app built with Vite**. **Do NOT use Next.js**, Remix, React Router "framework mode", Astro or any server-rendering framework. There is no Node server: the build output is static files, and the backend is Supabase.

---

## 1. What we are building (one paragraph)

Charak Ayurveda sells Ayurvedic medicines to doctors through MRs (medical representatives). The app lets **MRs**, from their phone browser, add doctors (with 4 photos), check in at visits with GPS, record samples and place orders. The **Admin** (the owner) approves doctors, confirms orders, marks payments, manages products, stock, batches and expiry, watches MR attendance and visits on a map, and downloads Excel reports. There is no native app: it is a mobile-first **React (Vite) web app** that can be installed as a PWA.

**Budget constraint:** the client paid ₹25,000 total. **Every service must be free tier** (except the domain and the hosting the client buys). Don't add a paid service or a paid npm/SaaS dependency without a written decision in Section 12.

---

## 2. Tech stack (chosen for ₹0 running cost)

| Layer | Choice | Why | Cost |
|---|---|---|---|
| Frontend | **React 19 + Vite 8 + TypeScript** (client-side SPA, **not Next.js**) | Fast, simple, builds to static files that any hosting can serve | Free |
| UI | **Tailwind CSS v4** (`@tailwindcss/vite` plugin) + **shadcn/ui** (Radix based, set up with the **Vite** template) | Ready-made accessible components, mobile friendly. shadcn/ui only copies component files into `src/components/ui`; it doesn't bring in Next.js | Free |
| Routing | **React Router v7** (`react-router-dom`, used as a plain SPA library with `createBrowserRouter`, **not** framework mode) | Standard | Free |
| Server state | **TanStack Query v5** | Caching, loading and error states, refetch | Free |
| Forms | **react-hook-form + zod** | Validation shared between form and API types | Free |
| Backend + DB + Auth | **Supabase** (PostgreSQL, Auth, Row Level Security, Edge Functions, RPC) | No server to write or maintain. Postgres is a real relational DB. Auth and permissions are built in | Free tier |
| Photos | **Cloudinary** (signed uploads) | Free 25 credits/month, auto-resize and auto-format (WebP/AVIF), CDN | Free tier |
| Maps | **Leaflet + react-leaflet + OpenStreetMap tiles** | Proposal promises OSM (Google Maps is paid) | Free |
| Charts | **Recharts** | Simple React charts | Free |
| Excel export | **ExcelJS** (client side) | Reports generated in the browser, no server cost | Free |
| Image compression | **browser-image-compression** | Shrink phone photos (often 4–8 MB) to ~200 KB **before** upload, which saves Cloudinary credits | Free |
| PWA | **vite-plugin-pwa** | "Add to home screen" on MR phones | Free |
| Hosting (frontend) | **Client's Hostinger plan** (static upload of `dist/`) **or Cloudflare Pages** (free) | It is only static files. See Section 10 | Client's plan / Free |
| Dates | **date-fns** (timezone: Asia/Kolkata) | Light | Free |

### 2.1 Why not SQL Server / PHP / MySQL / MongoDB?

- **SQL Server:** licence and hosting cost money. The free Express edition needs a Windows server or VM. It doesn't fit the budget. ❌
- **PHP + MySQL on Hostinger:** the client asked for a React web app, not PHP. ❌
- **Node/Express + MySQL:** possible, but it needs a Node-capable host (Hostinger Business plan or above, or a VPS). That costs more, and we would have to write and maintain auth, permissions and an API ourselves. Keep it only as the **fallback** (Section 11).
- **MongoDB:** this data is relational (doctor → orders → items → batches → payments), and reports need joins and SUM/GROUP BY. Postgres is the right fit. ❌
- **Supabase (PostgreSQL):** relational, free, includes Auth, row-level permissions, file-free API and SQL functions for atomic stock updates. ✅

### 2.2 Free-tier limits to respect (re-check on the vendor site before launch)

| Service | Free limit (approx., Oct 2026) | Our expected use | Watch out |
|---|---|---|---|
| Supabase | 500 MB DB, 50k monthly active users, 5 GB egress, 2 projects | <50 MB DB in year 1, <20 users | **A free project pauses after ~7 days with no activity.** Daily MR use keeps it awake. If the client goes quiet (festival holidays), it pauses: un-pause from the dashboard. The free tier has **no automatic backups you can download**, so we add our own (Task 8.4). |
| Cloudinary | 25 credits/month (1 credit ≈ 1 GB storage, or 1 GB bandwidth, or 1,000 transformations) | 4 photos × ~200 KB = ~1 MB per doctor, so 1,000 doctors ≈ 1 GB | Always compress before upload. Always serve `f_auto,q_auto,w_<size>` thumbnails. Never show originals in lists. |
| OSM tiles | Fair-use policy | Low | Set a proper attribution. Don't bulk-download tiles. |

---

## 3. Users and roles

| Role | Who | Device | Can do |
|---|---|---|---|
| `admin` | Owner (1–2 people) | Laptop + phone | Everything |
| `mr` | Medical representatives (~5–20) | Android phone browser | Own attendance, own doctors, own visits, own orders. Read products and stock availability. **Cannot** see other MRs' data, prices they shouldn't edit, or reports. |

- There is **no public signup**. The admin creates MR accounts.
- Login is **username + password** (OTP is a paid add-on, so it is not in scope). Supabase Auth needs an email, so the MR's username maps to a synthetic email such as `mr.ramesh@charak.app` (not a real inbox; auto-confirmed). A real email is optional.
- A **deactivated** MR cannot log in (ban the user in Supabase Auth and set `profiles.is_active = false`). Their old data stays.

---

## 4. Feature list (scope from the proposal)

### 4.1 MR app (mobile-first)
1. **Login / logout.** Password login.
2. **Start Day / End Day** (attendance). This records the time and GPS. It is the "MR login/logout time" in the proposal. Only one open day at a time. If the MR forgets to end the day, it auto-closes at 23:59 with a flag.
3. **Add doctor.** Name, clinic name, speciality, phone, WhatsApp, area, city, pincode, address, clinic GPS (a "use my location" button) and **4 photos** (e.g. doctor, clinic front, visiting card, other), plus a consent checkbox ("Doctor agreed to photos and location being stored"). The doctor is saved as **Pending** until the admin approves.
4. **My doctors.** A list with search and filter (Pending, Approved, Rejected). Rejected doctors show the reason, and the MR can edit and resubmit.
5. **Visit check-in.** Pick an approved doctor, then the app captures GPS + accuracy + time automatically. The MR adds notes, outcome (e.g. "met", "not available", "order taken") and an optional next-visit date. **Samples given** (product + qty) are recorded on the same visit.
6. **Place order.** Only for **approved** doctors. Pick products (showing available stock and price), enter qty and optional discount, and submit. The status is `placed`.
7. **My orders.** Status and payment status (read-only for the MR).
8. **Share on WhatsApp.** A button builds the order summary text and opens `https://wa.me/<doctor or company number>?text=<encoded>`. No paid API.
9. **Today summary.** Visits done, orders placed and samples given today.

### 4.2 Admin app
1. **Dashboard.** KPI cards (today's and this month's sales, pending orders, pending doctor approvals, items expiring within 30 days, low stock) plus charts: sales over time, sales by MR, top 10 medicines.
2. **MR management.** Create MR (name, phone, username, password), edit, reset password, activate or deactivate.
3. **Doctor approvals.** A Pending queue showing details, the 4 photos (lightbox) and the location on a map. Approve, or reject with a reason. The admin can also reassign a doctor to another MR.
4. **Doctors.** A list of all doctors with filters (MR, city, status) and a detail page (visits, orders, payments).
5. **Products.** CRUD: name, SKU, category, description, pack size, unit, MRP, selling price (price to doctor), GST %, HSN, image (Cloudinary), low-stock threshold, active flag.
6. **Stock and batches.** Add a stock receipt (batch no, mfg date, expiry date, qty, optional purchase cost). Manual adjustment with a reason (damage, correction). Stock movement history.
7. **Expiry.** A list of batches expiring in ≤30 days and ≤60 days, plus already expired ones. Highlighted on the dashboard.
8. **Orders.** A list with filters. Detail page. Actions: **Confirm** (this deducts stock FEFO, i.e. earliest expiry first; it fails if stock is short), **Cancel** (restores stock if it was already confirmed), **Mark dispatched**, **Mark delivered**. Edit qty before confirming. WhatsApp share button.
9. **Payments (manual).** Record a payment against an order: amount, mode (cash, UPI, bank transfer, cheque), reference no and date. Partial payments are allowed. The order `payment_status` is updated automatically (unpaid, partial, paid). Outstanding report per doctor.
10. **MR activity.** Per MR per day: start and end time, visits list, and a **map of check-ins** (Leaflet markers with popups).
11. **Reports (Excel download).** Sales (date range, by MR, by doctor, by product), MR performance (visits, orders, sales, attendance days), Doctors (list with status and MR), Stock (current by product and batch), Expiry (30/60/expired), Payments and outstanding.
12. **Settings.** Company name, address, GSTIN, company WhatsApp number, order number prefix, low-stock default.

### 4.3 Out of scope (paid add-ons, so do NOT build now)
Online payment gateway, OTP login, automatic WhatsApp or SMS messages, automatic expiry alerts, Google Sheets sync, profit/loss report, live MR tracking, native Android app.
> Design so these can be added later. For example, keep `purchase_cost` on batches (nullable) for a future P&L report, and keep order and payment status changes in one place (an RPC) so automatic WhatsApp can hook in later.

---

## 5. Key flows

### 5.1 Doctor onboarding
```
MR fills form + takes 4 photos
  → photos compressed in browser (~200 KB each)
  → each photo uploaded to Cloudinary (signed, folder charak/doctors/<doctor_id>/)
  → doctor row saved: status = 'pending'
Admin opens Approvals
  → Approve  → status = 'approved' (MR can now visit and order)
  → Reject   → status = 'rejected' + reason → MR edits → resubmit → 'pending'
```

### 5.2 Order lifecycle
```
placed ──(admin confirm: stock deducted FEFO)──► confirmed ──► dispatched ──► delivered
   │                                                │
   └──(admin/MR cancel)──► cancelled ◄──(admin cancel: stock restored)
payment_status: unpaid → partial → paid   (driven by sum of payments vs order total)
```
- **Price snapshot:** `order_items` stores `unit_price` and `gst_rate` at the time of the order. A later product price change must not alter old orders.
- **Stock is deducted only on Confirm**, inside one Postgres function (transaction), so two admins can't oversell.
- An MR can cancel only their own order while it is `placed`.

### 5.3 MR day
```
Start Day (GPS) → [Check-in at doctor → notes, samples, maybe order] × N → End Day (GPS)
```

### 5.4 Geolocation rules
- Use `navigator.geolocation.getCurrentPosition` with `enableHighAccuracy: true` and a 15 s timeout. Store `lat`, `lng` and `accuracy_m`.
- If permission is denied, show clear instructions to enable location. **Check-in is blocked without location** (it is the whole point of check-in). Add-doctor allows saving without GPS, with a warning.
- Geolocation works only on **HTTPS** (and localhost in dev).
- Optional: if the check-in is >500 m from the doctor's saved clinic location, flag it (`is_far = true`) for the admin to see. Don't block it.

---

## 6. Database schema (Supabase / PostgreSQL)

All tables have `id uuid primary key default gen_random_uuid()` and `created_at timestamptz default now()` unless noted. Money is `numeric(12,2)`. Store times in UTC (timestamptz) and display them in Asia/Kolkata.

```sql
-- enums
create type user_role      as enum ('admin','mr');
create type doctor_status  as enum ('pending','approved','rejected');
create type order_status   as enum ('placed','confirmed','dispatched','delivered','cancelled');
create type payment_status as enum ('unpaid','partial','paid');
create type payment_mode   as enum ('cash','upi','bank_transfer','cheque','other');
create type stock_move     as enum ('receipt','order_out','order_cancel_in','sample_out','adjustment');

profiles (            -- 1:1 with auth.users
  id uuid pk references auth.users on delete cascade,
  role user_role not null default 'mr',
  full_name text not null,
  username text unique not null,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz default now()
)

doctors (
  id, name, clinic_name, speciality, phone, whatsapp, email,
  address, area, city, pincode,
  lat double precision, lng double precision,
  status doctor_status default 'pending',
  rejection_reason text,
  consent_given boolean not null,          -- must be true to save
  created_by uuid references profiles,     -- MR who added
  assigned_mr_id uuid references profiles, -- defaults to created_by
  approved_by uuid references profiles, approved_at timestamptz,
  updated_at timestamptz
)

doctor_photos (
  id, doctor_id uuid references doctors on delete cascade,
  kind text check (kind in ('doctor','clinic','visiting_card','other')),
  position smallint check (position between 1 and 4),
  cloudinary_public_id text not null,
  secure_url text not null,
  unique (doctor_id, position)
)

products (
  id, name, sku text unique, category, description,
  pack_size text, unit text,               -- e.g. '100 ml', 'bottle'
  mrp numeric(12,2), price numeric(12,2) not null,  -- price to doctor
  gst_rate numeric(5,2) not null default 0, hsn text,
  image_public_id text, image_url text,
  low_stock_threshold int default 10,
  is_active boolean default true, updated_at
)

product_batches (
  id, product_id references products,
  batch_no text not null, mfg_date date, expiry_date date not null,
  qty_received int not null check (qty_received > 0),
  qty_available int not null check (qty_available >= 0),
  purchase_cost numeric(12,2),             -- nullable, for future P&L
  received_on date default current_date,
  unique (product_id, batch_no)
)

stock_movements (     -- append-only ledger, never update/delete
  id, product_id, batch_id, type stock_move,
  qty int not null,                        -- +in / -out
  order_id uuid null, visit_id uuid null,
  note text, created_by uuid references profiles
)

orders (
  id, order_no text unique not null,       -- e.g. CA-2026-00042 (sequence)
  doctor_id references doctors, mr_id references profiles,
  status order_status default 'placed',
  subtotal, discount_total, gst_total, grand_total numeric(12,2),
  amount_paid numeric(12,2) default 0,
  payment_status payment_status default 'unpaid',
  notes text,
  placed_at timestamptz default now(),
  confirmed_at, confirmed_by, dispatched_at, delivered_at,
  cancelled_at, cancelled_by, cancel_reason
)

order_items (
  id, order_id references orders on delete cascade, product_id,
  product_name text,                       -- snapshot
  qty int check (qty > 0),
  unit_price numeric(12,2), discount_pct numeric(5,2) default 0,
  gst_rate numeric(5,2), line_total numeric(12,2)
)

payments (
  id, order_id references orders, amount numeric(12,2) check (amount > 0),
  mode payment_mode, reference text, received_on date,
  recorded_by references profiles, note text
)

attendance (
  id, mr_id references profiles, work_date date not null,
  start_at timestamptz not null, start_lat, start_lng, start_accuracy_m,
  end_at timestamptz, end_lat, end_lng, end_accuracy_m,
  auto_closed boolean default false,
  unique (mr_id, work_date)
)

visits (
  id, mr_id, doctor_id, attendance_id null,
  checkin_at timestamptz default now(),
  lat, lng, accuracy_m, is_far boolean default false,
  outcome text, notes text, next_visit_date date
)

visit_samples (
  id, visit_id references visits on delete cascade,
  product_id, batch_id null, qty int check (qty > 0)
)

app_settings (        -- single row, id = 1
  id int pk default 1 check (id = 1),
  company_name, address, gstin, whatsapp_number, order_prefix text default 'CA',
  default_low_stock int default 10
)
```

**Indexes:** `doctors(status)`, `doctors(assigned_mr_id)`, `orders(mr_id, placed_at)`, `orders(doctor_id)`, `orders(status)`, `visits(mr_id, checkin_at)`, `product_batches(product_id, expiry_date)`, `attendance(mr_id, work_date)`.

**Useful views** (for reports and the dashboard, reading from the DB rather than computing in JS):
- `v_product_stock`: product + total `qty_available` + nearest expiry + `is_low_stock`
- `v_expiring_batches`: batches with `days_left = expiry_date - current_date`, filtered to `qty_available > 0`
- `v_order_summary`: order + doctor name + MR name + outstanding (`grand_total - amount_paid`)
- `v_mr_daily`: per MR per date: start, end, visit count, orders count, sales total

### 6.1 Postgres functions (RPC), where business rules live
All are `security definer` with an explicit `is_admin()` or ownership check inside, and each runs in a single transaction.

| Function | Who | Does |
|---|---|---|
| `is_admin()` | helper | `select role = 'admin' and is_active from profiles where id = auth.uid()` |
| `place_order(doctor_id, items jsonb, notes)` | MR/admin | Checks the doctor is approved (and assigned to the MR, if an MR is calling). Reads **current** prices from `products` (never trust prices from the client). Computes totals, creates the order and items, returns the order. |
| `confirm_order(order_id)` | admin | Locks batches (`for update`). Allocates qty FEFO (earliest `expiry_date` first, skipping expired batches). Writes `stock_movements`. Sets the status. Raises a clear error if stock is short. |
| `cancel_order(order_id, reason)` | admin, or MR (own + placed) | If it was confirmed, restores qty to the same batches from `stock_movements`. |
| `set_order_status(order_id, status)` | admin | dispatched / delivered transitions only, valid order only |
| `record_payment(order_id, amount, mode, ref, date)` | admin | Inserts the payment and recomputes `amount_paid` and `payment_status`. Rejects overpayment. |
| `receive_stock(product_id, batch_no, mfg, expiry, qty, cost)` | admin | Inserts the batch + movement |
| `adjust_stock(batch_id, delta, note)` | admin | Adjustment + movement; can't go below 0 |
| `start_day(lat,lng,acc)` / `end_day(lat,lng,acc)` | MR | Attendance |
| `checkin_visit(doctor_id, lat, lng, acc, outcome, notes, next_date, samples jsonb)` | MR | Visit + samples (+ sample stock out, see open question Q2) |
| `approve_doctor(id)` / `reject_doctor(id, reason)` | admin | |

### 6.2 Row Level Security (turn RLS **on** for every table)
- `profiles`: a user reads their own row; the admin reads and writes all. No one can change their own `role`.
- `doctors`, `doctor_photos`: an MR reads and inserts rows where `assigned_mr_id = auth.uid()`, and can update only while `status in ('pending','rejected')`. The admin has full access.
- `products`, `product_batches`, `v_product_stock`: every authenticated user reads. **MRs don't read `purchase_cost`** (expose a view without it, or revoke the column). Only the admin writes.
- `orders`, `order_items`, `payments`: an MR reads their own. Writes go **only through RPC**. The admin has full access.
- `attendance`, `visits`, `visit_samples`: an MR reads and inserts their own. The admin reads all.
- `stock_movements`, `app_settings`: the admin reads and writes. MRs read `app_settings` (they need the WhatsApp number).

### 6.3 Edge Functions (Supabase, Deno), needed because they hold secrets
| Function | Why |
|---|---|
| `admin-create-user` | Creating auth users needs the service-role key, which must **never** be in the frontend. Verify the caller is admin. Create the user with `email_confirm: true` and insert the profile. |
| `admin-update-user` | Reset password, ban or unban (deactivate). |
| `cloudinary-sign` | Returns `{signature, timestamp, api_key, folder}` for a **signed** upload. Verify the caller is logged in. Restrict the folder to `charak/doctors/<id>` or `charak/products`. |
| `cloudinary-delete` | Admin only. Deletes images when a photo is replaced or a doctor or product is deleted. |

---

## 7. Photos (Cloudinary) — rules
1. **Signed uploads only** (no unsigned preset), so strangers can't fill the account.
2. Compress in the browser first: `browser-image-compression` with `{ maxSizeMB: 0.3, maxWidthOrHeight: 1600, useWebWorker: true }`.
3. Use `<input type="file" accept="image/*" capture="environment">` so the phone opens the camera directly (still allow gallery).
4. Folders: `charak/doctors/<doctor_id>/<position>`, `charak/products/<product_id>`.
5. Store `public_id` + `secure_url` in the DB. Build display URLs with transformations: lists use `w_200,h_200,c_fill,f_auto,q_auto`; detail views use `w_1000,f_auto,q_auto`.
6. Show upload progress per photo and allow retry; mobile networks are weak. The doctor form can't be submitted until all required photos are uploaded (how many are required: see Q1).
7. Cloudinary keys: **cloud name** and **API key** may go in the frontend. The **API secret goes only into the Edge Function secrets.**

---

## 8. Project structure

Frontend and backend are **separate folders** in one repo:
- **`frontend/`** is the React + Vite app. It builds to static files (`dist/`) that go on the hosting.
- **`backend/`** is the Supabase project as code: SQL migrations (tables, RLS, functions) and Edge Functions. It is deployed to Supabase with the CLI. There is **no Node/Express server** to host.

```
charak_app/
├── CHARAK_APP_PLAN.md          ← this file
├── CLIENT_QUESTIONS.md         ← questionnaire for the client
├── frontend/                   ← React + Vite (main app UI)
│   ├── public/                 (icons, manifest assets)
│   ├── src/
│   │   ├── main.tsx, App.tsx, router.tsx
│   │   ├── lib/                supabase.ts, cloudinary.ts, geo.ts, whatsapp.ts,
│   │   │                       excel.ts, format.ts (₹, dates IST), queryClient.ts
│   │   ├── types/              database.types.ts (generated by supabase CLI)
│   │   ├── auth/               AuthProvider, RequireRole, LoginPage
│   │   ├── components/ui/      shadcn components
│   │   ├── components/         PhotoUploader, MapView, DataTable, KpiCard, StatusBadge…
│   │   ├── features/
│   │   │   ├── mr/             today, attendance, doctors, visits, orders
│   │   │   └── admin/          dashboard, mrs, approvals, doctors, products,
│   │   │                       stock, expiry, orders, payments, activity, reports, settings
│   │   └── hooks/
│   ├── .env.example
│   └── vite.config.ts
└── backend/                    ← Supabase (DB + auth + edge functions)
    ├── README.md
    └── supabase/
        ├── config.toml
        ├── migrations/         0001_schema.sql, 0002_rls.sql, 0003_functions.sql, 0004_views.sql, 0005_seed.sql
        └── functions/          admin-create-user/, admin-update-user/, cloudinary-sign/, cloudinary-delete/
```
Run frontend commands inside `frontend/` and Supabase CLI commands inside `backend/`.

**Routes**
```
/login
/mr                 → Today (start/end day, quick actions)
/mr/doctors         /mr/doctors/new   /mr/doctors/:id
/mr/visit/new?doctor=:id
/mr/orders          /mr/orders/new?doctor=:id   /mr/orders/:id
/admin              → Dashboard
/admin/mrs          /admin/approvals   /admin/doctors   /admin/doctors/:id
/admin/products     /admin/stock       /admin/expiry
/admin/orders       /admin/orders/:id  /admin/payments
/admin/activity     /admin/reports     /admin/settings
```
After login, redirect by role. An MR opening `/admin/*` is sent to `/mr`.

**Env vars (`frontend/.env`; never commit real values)**
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_CLOUDINARY_CLOUD_NAME=
# Edge function secrets (set via `supabase secrets set`, NOT in .env):
# CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, SUPABASE_SERVICE_ROLE_KEY (auto-provided)
```

---

## 9. Tasks (do in order; each phase ends with something demoable)

> Payment milestone: **"Demo of Admin and MR system" = ₹10,000.** Phases 1–6 are what gets demoed.

### Phase 0 — Setup
- [ ] 0.1 Create Supabase project (region: **Mumbai `ap-south-1`**). Use an account in the client's or company's name and save the credentials in the handover sheet.
- [ ] 0.2 Create the Cloudinary account (free) and note the cloud name, API key and secret.
- [ ] 0.3b shadcn/ui: in `frontend/` run `npx shadcn@latest init -t vite -b radix -y --no-monorepo` (the **Vite** template, never `next`), then add: button input label card badge sonner dialog select textarea table tabs dropdown-menu sheet separator skeleton avatar. Check that `npm run build` still passes.
- [x] 0.3 `npm create vite@latest frontend -- --template react-ts` (React + Vite, **not** `create-next-app`). Add Tailwind v4 (`tailwindcss` + `@tailwindcss/vite`), react-router-dom, TanStack Query, react-hook-form, zod, @hookform/resolvers, @supabase/supabase-js, date-fns. Node 24 LTS (via nvm in WSL).
- [ ] 0.4 In `backend/`: `npx supabase init` (done: public signup is off in `config.toml`), then `npx supabase link --project-ref <ref>` once the Supabase project exists.
- [x] 0.5 Linting (oxlint, which comes with the Vite template) + Prettier. Path alias `@/`. `.env.example`. `.gitignore` (`.env`, `dist`). Git repo.
- [ ] 0.6 Match brand colours, fonts and logo with the existing landing page.
- **Done when:** the app runs locally and shows a styled placeholder page.

### Phase 1 — Database and security
- [ ] 1.1 Migration `0001_schema.sql`: enums and tables exactly as in Section 6, plus the order number sequence.
- [ ] 1.2 `0002_rls.sql`: enable RLS on every table and add the policies from 6.2.
- [ ] 1.3 `0003_functions.sql`: `is_admin()` and all the RPCs from 6.1.
- [ ] 1.4 `0004_views.sql`: the views from Section 6.
- [ ] 1.5 `0005_seed.sql`: `app_settings` row and a few sample products and batches (dev only).
- [ ] 1.6 Generate TS types: in `backend/`, run `npx supabase gen types typescript --linked > ../frontend/src/types/database.types.ts`.
- [ ] 1.7 Create the first admin manually (Supabase dashboard → Auth → add user, then insert a `profiles` row with role `admin`).
- [ ] 1.8 **Test RLS:** as an MR user, try to read another MR's doctor or order. It must return nothing. Try calling `confirm_order` as an MR. It must fail.
- **Done when:** all migrations apply cleanly on a fresh DB (`supabase db reset`) and the RLS tests pass.

### Phase 2 — Auth and app shell
- [ ] 2.1 `lib/supabase.ts` client. `AuthProvider` (session + profile + role).
- [ ] 2.2 Login page: username + password (map username → synthetic email). Show a friendly error message.
- [ ] 2.3 `RequireRole` guard and role-based redirect. Block inactive users (sign them out and show a message).
- [ ] 2.4 Layouts: **MR** = bottom tab bar (Today, Doctors, Orders, More) with large tap targets; **Admin** = sidebar on desktop, drawer on mobile.
- [ ] 2.5 Edge Functions `admin-create-user` and `admin-update-user`, plus the Admin → MRs page (list, create, edit, reset password, activate/deactivate).
- **Done when:** the admin creates an MR, and the MR logs in on a phone and lands on `/mr`; a deactivated MR can't log in.

### Phase 3 — Products and stock (admin)
- [ ] 3.1 Products CRUD with image upload (Cloudinary sign function; reuse `PhotoUploader`).
- [ ] 3.2 `cloudinary-sign` and `cloudinary-delete` Edge Functions + `lib/cloudinary.ts` (upload with progress, URL builder).
- [ ] 3.3 Stock page: per-product totals (`v_product_stock`), batch list, "Receive stock" form, "Adjust" dialog, movement history.
- [ ] 3.4 Expiry page: tabs for ≤30 days, ≤60 days and Expired (`v_expiring_batches`), coloured badges.
- **Done when:** the admin adds a product with an image, receives 2 batches with different expiries, and sees them on the expiry list.

### Phase 4 — Doctors (MR add, admin approve)
- [ ] 4.1 `PhotoUploader` component: 4 slots, camera capture, compression, progress, retry, replace.
- [ ] 4.2 `lib/geo.ts`: `getPosition()` promise wrapper with timeout and accuracy, plus friendly permission errors.
- [ ] 4.3 MR → Add doctor form (zod validation, Indian phone 10 digits, pincode 6 digits, consent required).
- [ ] 4.4 MR → My doctors list and detail. Edit and resubmit if rejected.
- [ ] 4.5 Admin → Approvals queue: photos lightbox, mini map, approve, reject with reason.
- [ ] 4.6 Admin → Doctors list and detail (filters, reassign MR).
- **Done when:** an MR adds a doctor with 4 phone photos, the admin approves, and the doctor shows as Approved for the MR.

### Phase 5 — Attendance and visits (MR)
- [ ] 5.1 MR Today page: Start Day / End Day buttons (GPS), today's counters.
- [ ] 5.2 Visit check-in form: approved doctor picker (search), auto GPS, outcome, notes, next visit date, samples (product + qty rows).
- [ ] 5.3 Visit history for the MR.
- [ ] 5.4 Scheduled auto-close of open days at 23:59 IST: `pg_cron` job (enable the extension in Supabase) that sets `end_at` and `auto_closed = true`.
- [ ] 5.5 Admin → MR Activity: pick MR + date, see the attendance times, the visits table and a Leaflet map with check-in markers (+ clinic location if `is_far`).
- **Done when:** an MR starts the day, checks in at 2 doctors and ends the day; the admin sees both markers on the map with times.

### Phase 6 — Orders and payments
- [ ] 6.1 MR → New order: approved doctor, product picker with available stock and price, qty, discount %, live totals (display only; the server recalculates), submit via `place_order`.
- [ ] 6.2 MR → My orders list and detail.
- [ ] 6.3 `lib/whatsapp.ts`: build the order summary text (order no, doctor, items, qty, total) and `wa.me` link; a share button on the order detail (MR and admin).
- [ ] 6.4 Admin → Orders list (filters: status, MR, doctor, date) and detail. Confirm, cancel, dispatch and deliver buttons with confirm dialogs. Show the RPC error when stock is short.
- [ ] 6.5 Admin → Record payment dialog (`record_payment`), payment history on the order, outstanding badge.
- [ ] 6.6 Admin → Payments page: all payments, plus outstanding per doctor.
- **Done when:** an MR places an order, the admin confirms it (stock drops from the earliest-expiry batch first), the admin records 2 partial payments and the order becomes Paid, and the WhatsApp share opens with the correct text.

### Phase 7 — Dashboard and reports
- [ ] 7.1 Admin dashboard KPI cards (from views or RPC; no heavy client-side aggregation).
- [ ] 7.2 Charts (Recharts): daily sales (last 30 days), sales by MR (this month), top 10 products.
- [ ] 7.3 `lib/excel.ts` using ExcelJS: a generic `exportToXlsx(sheetName, columns, rows)` with ₹ and date formats and a bold header.
- [ ] 7.4 Reports page: date range + filters, then download **Sales, MR performance, Doctors, Stock, Expiry, Payments/Outstanding**.
- **Done when:** every report downloads and opens correctly in Excel and in Google Sheets on a phone.

### Phase 8 — Polish, PWA, backups
- [ ] 8.1 PWA: manifest (name, icons, theme colour), `vite-plugin-pwa`, install prompt for MRs. Cache the app shell only; **do not** cache API data offline (out of scope).
- [ ] 8.2 Empty states, loading skeletons, error toasts, and confirm dialogs on every destructive action.
- [ ] 8.3 Test on a low-end Android phone with Chrome on a slow 3G profile.
- [ ] 8.4 **Backups:** a free GitHub Actions workflow that runs a daily `pg_dump` of the Supabase DB and stores it as an encrypted artifact or in a private repo, plus the admin's "Export all data" button (Excel). The proposal promises "your data is yours, export anytime".
- [ ] 8.5 Admin → Settings page.
- [ ] 8.6 Security pass: no service key in the bundle (`grep` the `dist/` output), RLS on every table, Edge Functions check the role, the Cloudinary secret only on the server.

### Phase 9 — Deploy and handover
- [ ] 9.1 Build with `npm run build`. Deploy `dist/` (Section 10). Set SPA fallback (all routes → `index.html`).
- [ ] 9.2 Domain: point `app.<domain>` (subdomain) at the app; the landing page stays at the root. Add a "Login" link on the landing page.
- [ ] 9.3 Supabase Auth: set the Site URL and redirect URLs to the production domain.
- [ ] 9.4 Create the real admin and MR accounts, and enter the real products and opening stock (or import a CSV).
- [ ] 9.5 Handover doc: all logins (Supabase, Cloudinary, hosting, domain) in the client's name, a 1-page "how to use" guide for the admin and for MRs (Hindi/English), and how to un-pause Supabase.

---

## 10. Deployment options (all ₹0 extra)

| Option | How | Notes |
|---|---|---|
| **A. Client's Hostinger plan** (recommended if already bought) | Upload `dist/` to `public_html/app` or to a subdomain folder. Add `.htaccess` with an SPA rewrite: `RewriteEngine On`, `RewriteCond %{REQUEST_FILENAME} !-f`, `RewriteCond %{REQUEST_FILENAME} !-d`, `RewriteRule . /index.html [L]` | SSL is free on Hostinger. Any plan works because these are static files only. |
| **B. Cloudflare Pages** | Connect the Git repo. Build `npm run build` with output `dist`. Add a custom domain `app.<domain>` | Free, auto-deploys on push. Add `_redirects` with `/* /index.html 200`. |

The backend is Supabase (hosted by them, free), so the hosting **doesn't need Node, PHP or a database.**

---

## 11. Fallback plan (only if Supabase becomes unsuitable)
If the free-tier pause or limits become a problem and the client won't pay ~$25/month for Supabase Pro:
- **Option 1:** keep the same React frontend and move the backend to **Node.js (Express or Fastify) + Prisma + MySQL** on the client's Hostinger plan, if it supports Node.js apps (Business plan or above). Re-implement the RPCs as API routes and RLS as middleware. The schema in Section 6 maps 1:1 to MySQL.
- **Option 2:** self-host Postgres on a cheap VPS (~₹400–600/month). More maintenance.

Keep business logic in clearly named SQL functions and a single `lib/api/*` layer in the frontend, so that swapping the backend later only touches that layer.

### 11.1 Docker / SQL Server option (possible, but not recommended for this budget)

**Can it be done?** Yes. Here is what it actually needs:

| Need | Why |
|---|---|
| **A VPS** (e.g. Hostinger KVM 1/2, ~₹400–700/month on long-term promo, so ~₹5,000–8,500/year; renewal costs more; verify the price) | Docker **does not run on shared/Premium web hosting**. It needs root access on a VPS. |
| **≥2 GB RAM** (4 GB is safer) | SQL Server on Linux needs at least 2 GB RAM by itself. Postgres needs ~200 MB. |
| **SQL Server Express** (`mcr.microsoft.com/mssql/server:2022-latest`, `MSSQL_PID=Express`) | The licence is free, with a **10 GB DB limit** (enough for us) and limited CPU/RAM use. Developer edition is **not allowed in production**. |
| **Our own backend API** (Node.js + Express/Fastify + Prisma, or .NET 8 Web API) | The browser can't talk to SQL Server directly. We must write login (JWT + bcrypt), role checks, every API route, Cloudinary signing, input validation and rate limiting ourselves. That is roughly **+40–60% dev time** compared with Supabase. |
| **Nginx + Let's Encrypt** (or Caddy) | HTTPS is mandatory for GPS check-in. |
| **Server care** | OS security updates, Docker updates, firewall (`ufw`: only 22/80/443 open; **never expose 1433**), daily DB backups to off-server storage, monitoring, disk space. Someone has to own this every month, so it falls under the ₹1,000/month maintenance. |

**docker-compose sketch (if chosen):**
```yaml
services:
  db:    { image: mcr.microsoft.com/mssql/server:2022-latest, environment: [ACCEPT_EULA=Y, MSSQL_PID=Express, MSSQL_SA_PASSWORD=${SA_PASSWORD}], volumes: [dbdata:/var/opt/mssql], restart: always }   # or postgres:16-alpine (much lighter)
  api:   { build: ./api, env_file: .env, depends_on: [db], restart: always }
  web:   { image: caddy:2, ports: ["80:80","443:443"], volumes: [./frontend/dist:/srv, ./Caddyfile:/etc/caddy/Caddyfile, caddy_data:/data], restart: always }   # serves React + reverse-proxies /api → api
  backup:{ image: <cron + sqlcmd/pg_dump>, volumes: [./backups:/backups] }  # nightly dump, copy off-server
volumes: { dbdata: {}, caddy_data: {} }
```

**Comparison**

| | Supabase (current plan) | VPS + Docker + SQL Server Express | VPS + Docker + Postgres |
|---|---|---|---|
| Monthly running cost | ₹0 | VPS ₹400–700 | VPS ₹400–700 |
| Fits proposal hosting (₹5–7k/yr)? | Yes (static hosting only) | Only a small VPS on a promo price; renewal is higher | Same |
| Dev effort | Lowest | Highest (own API + auth) | High (own API + auth) |
| Server maintenance | None | Yes | Yes |
| Free-tier pause risk | Yes (after 7 days idle) | No | No |
| Backups | We add GitHub Action | We add cron + off-site copy | We add cron + off-site copy |

**Recommendation:** stay on **Supabase** for this ₹25,000 project. Choose VPS + Docker only if (a) the client agrees to pay for the VPS, **and** (b) there is a team reason to own the server (e.g. the team knows .NET/SQL Server well, or the client wants everything on one server). Even then, **prefer Postgres over SQL Server** in Docker: it is lighter on RAM, has no 10 GB cap, and the schema in Section 6 works as is. Record the final choice in Section 12.

---

## 12. Decision log
| Date | Decision | By |
|---|---|---|
| 31 Oct 2026 | React + Vite SPA (not PHP). Supabase Postgres for DB, Auth and RLS. Cloudinary for photos. OSM/Leaflet for maps. ExcelJS for reports. | Team |
| 31 Oct 2026 | Frontend is **plain React (Vite)**. **No Next.js** or any SSR framework. | Team |
| 31 Oct 2026 | Repo split into `frontend/` (React) and `backend/` (Supabase migrations + Edge Functions). | Team |
| | | |

## 13. Open questions for the client (ask before or during Phase 4–6)
> The full client questionnaire (products, pricing, stock, orders, MRs, doctors) is in **`CLIENT_QUESTIONS.md`**. Put the client's answers back into this plan (and into Section 12 if they change a decision). The short list below is the minimum needed to build.

- **Q1.** Are all 4 doctor photos **mandatory**, or is a minimum of 1 enough? Which 4 (doctor, clinic, visiting card, prescription pad?)
- **Q2.** Should **samples given** be deducted from stock, or only recorded? (Default in this plan: recorded only, no stock deduction; change `checkin_visit` if yes.)
- **Q3.** Can an MR place an order without a visit check-in (e.g. a phone order)? (Default: yes.)
- **Q4.** Which prices does the MR see: MRP only, or the doctor price too? Can MRs give a discount, and up to what %?
- **Q5.** GST: show prices inclusive or exclusive of GST? Is a GST invoice PDF needed? (Not in the proposal. If needed, it's a "small new feature".)
- **Q6.** Should the WhatsApp share go to the **doctor's** number or the **company's** number?
- **Q7.** Is the landing page React or plain HTML, and where is it hosted? (This decides whether the app lives at `app.<domain>` or `/app`.)
- **Q8.** Roughly how many MRs, doctors and products at launch? (To confirm free tiers are enough.)

## 14. Definition of done (whole project)
- Every item in Section 2 of the proposal ("What is included") works on a real Android phone (MR) and a laptop (admin).
- RLS tested: no MR can see another MR's data.
- Reports open in Excel.
- Backups are running.
- All accounts are handed over in the client's name.
- Monthly running cost = **₹0** (besides hosting and domain renewal).
