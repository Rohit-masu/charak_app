# Manual testing guide

How to try every feature of the Admin + MR app by hand, and what you should see. Tick the boxes as you go.

## 1. Start the app

**Option A: Docker** (needs Docker Desktop running, with WSL integration on for Ubuntu)

```bash
cd ~/charak-app
cp .env.docker.example .env        # DEMO_DATA=1 is already set
docker compose up --build
```

Open **http://localhost:8080**.

**Option B: without Docker** (three WSL terminals)

```bash
cd ~/pgdev && node start.mjs                 # database
cd ~/charak-app/backend && npm run dev       # API on :4000
cd ~/charak-app/frontend && npm run dev      # app on :5173
```

Open **http://localhost:5173**. The dev database already has the demo data.

**Demo logins.** All use the password `Demo@2026pass`.

| Username | Role | Use it to test |
| --- | --- | --- |
| `admin` | Admin | Everything: approvals, stock, orders, payments, reports, website |
| `ravi` | Medical Representative (MR) | Field work on a phone |
| `amit` | MR | A second MR, to check that MRs cannot see each other's data |
| `sunita` | Team Leader (TL) | Leads Ravi and Amit |

Tip: open each user in a different browser or a private window, so you can stay logged in as several people at once.

## 2. Actors and what each can do

Admin can create more roles on the **Roles** page (for example an "Accounts" role with only *Record payments*). The table shows the default roles.

| Feature | Admin | Team Leader | MR | Delivery Boy |
| --- | --- | --- | --- | --- |
| Dashboard | ✔ | – (opens Attendance) | ✔ | ✔ |
| Attendance | Sees everyone | Own day + team board | Own day | Own day |
| Doctors | Add, approve, reject, edit all | Sees team's approved doctors | Adds own doctors (4 photos, consent, location) | – |
| Visits | Sees all | Sees team's | Checks in at own doctors | – |
| Tasks | Gives to anyone | Gives to own team | Completes own | Completes own |
| Targets | Sets for anyone | Views team's (visits only, no ₹) | Views own | – |
| Orders | Confirm, dispatch, deliver, cancel, change until dispatch | Views team's orders **without ₹ amounts** | Places for own approved doctors; changes or cancels before confirmation; marks own dispatched orders delivered | – |
| GST invoice | Makes it after dispatch; sets company details | – | Views and prints the invoice of own orders | – |
| Payments | Records and corrects | – | – | – |
| Products and stock | Manage products, batches, expiry | – | Views products | – |
| Reports and CSV | ✔ | – | – | – |
| Website content | ✔ | – | – | – |
| Employees, teams, roles | ✔ | Sees "My team" | – | – |

## 3. Phone view

- **On the computer:** press F12 → *Toggle device toolbar* (Ctrl+Shift+M) → choose a 360 px wide phone. Reload.
- **On a real phone** (same Wi-Fi): open `http://<computer's IP>:8080`. First set `APP_ORIGIN=http://<IP>:8080` in `.env` and restart, or logins will be refused.
  - Attendance and visit check-in will not work there: browsers give the location only on `localhost` or HTTPS. Test those two on the computer (device toolbar) now, and on the phone after hosting with HTTPS.
- **What the MR sees on a phone:**
  - Bottom tabs: Dashboard · Attendance · Doctors · Orders · Menu.
  - Menu, grouped: Visits, Tasks, Targets, Products, Change password, Log out.
- **On a computer:** the dark sidebar on the left has groups (Overview, Field work, Sales, Inventory, Website, People). Click a group name to fold it; the group of the open page stays open.

## 4. Test scripts

### 4.1 MR day (log in as `ravi`, phone view)

- [ ] The Dashboard shows a "Your day" card. It shows *Started at …* because the demo data already started Ravi's day.
- [ ] **Attendance** → *End my day* → allow location → the day shows the start time, end time and hours.
- [ ] **Doctors** → *Add doctor* → fill the form, add 4 photos (any JPEGs), tick consent → saved as *Waiting for approval*.
- [ ] **Orders** → *New order* → choose Dr Meera Joshi → + / − quantities → the total updates → *Place order* → the order page opens with status *Placed*.
- [ ] On the order page, *Cancel order* is available while it is Placed. Try it on a second order.
- [ ] **Tasks** → two tasks from Sunita and Admin; one is marked *Overdue* → *Mark done* with a note.
- [ ] **Targets** → this month: visits 60 and order value ₹50,000, with progress bars.
- [ ] Log in as `amit`: none of Ravi's doctors, orders or tasks are visible.

### 4.2 Admin office work (log in as `admin`, desktop)

- [ ] **Doctors** → open the doctor Ravi just added → *Approve*. The doctor can now receive orders.
- [ ] **Orders** → open Ravi's new order → *Confirm order*. This checks stock.
  - Try an order for more packs than are in stock: the error lists what is missing.
- [ ] *Mark dispatched* → the products list each batch with its expiry. Stock is taken from the batch that expires first.
  - **Products** → open the Capsule → the batch quantities went down and the history shows *Order ORD-…*.
- [ ] *Mark delivered* (or log in as the MR of that order: the MR can do it too).
- [ ] **Sales → Invoice settings** → fill in the company name, address, GSTIN (15 characters) and Udyam number → *Save*. A wrong GSTIN is refused.
- [ ] On a dispatched order → *Make GST invoice* → check *Bill to* and *Place of supply* → *Make invoice*. The order now shows *Invoice CA/2026-27/0001*.
  - Open it → *Save as PDF* → in the print window choose *Save as PDF*. Delhi as place of supply shows CGST + SGST; another state shows IGST.
  - A second order gets the next number; the same order never gets two.
- [ ] On a placed or confirmed order → *Change order* → change the packs → *Save changes*. After an invoice, *Change order* is gone.
- [ ] *Record payment* → enter less than the total → the order shows *Part paid* and the amount due.
  - Try to pay more than is due: it is refused and shows how much is due.
- [ ] *Correct a payment* → enter the amount to take back and a reason → the payment list shows a red negative line.
- [ ] Try *Cancel* on an order that has a payment: not allowed.
- [ ] **Payments** → every payment with filters by date and mode, and the total.
- [ ] **Tasks** → *Give a task* to Amit with a due date → log in as `amit` and complete it.
- [ ] **Targets** → *Set a target* for Amit → progress appears immediately.
- [ ] **Attendance** → *Team attendance* for today: who started, start and end times (tap a time to open the map), and the *Not started* list.

### 4.3 Team Leader (log in as `sunita`)

- [ ] The home page is Attendance, with the team board.
- [ ] **Orders** shows Ravi's and Amit's orders with status and packs, but **no rupee amounts**, in the list and on the order page.
- [ ] **Targets** shows visit progress only; there is no order-value line.
- [ ] **Tasks** → *Give a task* offers only Ravi and Amit.
- [ ] There is no Reports, Payments or Website section.

### 4.4 Reports (log in as `admin`)

- [ ] **Reports** opens on the last 30 days. Change *From* and *To* to change the period.
- [ ] Top tiles: Order value (cancelled orders are not counted), Money received (payments dated in the period), Due now (all open orders, any date), Visits.
- [ ] Order counts by status.
- [ ] *Order value per day* chart: hover a bar to see the day's value, orders and visits.
- [ ] *By employee* table (visits, orders, order value, money received) and *Top products*.
- [ ] Buttons **Orders CSV / Payments CSV / Visits CSV / Attendance CSV** download files that open directly in Excel, with ₹ and Hindi names shown correctly.

### 4.5 Website content (log in as `admin`)

The app's **Website** section changes the public website (ayurvedacharak.com).

| Page in the app | What it changes on the website |
| --- | --- |
| Web products | Product cards: name, category, pack size, badge (e.g. "Coming soon"), price, strike-through MRP, description, highlights, ingredients, directions, photo, order, show/hide |
| Offers | Combo offers: products in the offer, offer price (must be below the price bought one by one), tag, show/hide |
| Contact & banners | WhatsApp number, phone, email, address, hours; the scrolling announcement bar; GST rate and "prices include GST"; note under the cart total |
| Images | Upload pack photos (JPEG/PNG/WebP, up to 2 MB), then choose them in Web products |

**See the changes locally before hosting.** In Windows, in the website folder:

```powershell
cd C:\Users\DELL\OneDrive\Desktop\Charak-ayurveda
$env:VITE_CMS_URL="http://localhost:8080"; npx vite --port 5175   # use http://localhost:4000 for option B
```

Open http://localhost:5175.

- [ ] Change the Oil price in **Web products** → reload the website once: it shows the new price.
- [ ] Upload a photo in **Images** and choose it for Oil → the Oil card shows it.
- [ ] Hide Majun → Majun disappears from the shop, and so does *The complete range* offer, because it contains Majun.
- [ ] Change an announcement line → the green bar at the top changes.

The live website stays as it is until the app is hosted and `VITE_CMS_URL` is set in Vercel.

## 5. Not in the app yet (points to discuss with the client)

| Missing | Note |
| --- | --- |
| Delivery Boy order flow | Postponed by the client. Admin and the MR (own orders) mark orders delivered. |
| Credit notes | An invoice cannot be cancelled or reduced; returns need a credit note flow. |
| Returns | No returns after dispatch, and no stock coming back. |
| Expenses / TA-DA, leave | Not built. |
| Live MR tracking | Only the start and end of the day and the visit check-ins have a location. |
| Notifications | No SMS, WhatsApp or e-mail alerts (free tools only, per the project rules). |
| Forgot password | Admin resets the password on the Employees page. There is no e-mail reset. |
| Website hero banners, About, FAQ | Not editable from the app yet; only products, offers, contact, GST and announcements are. |
| Reports for Team Leaders | Reports are for Admin only. |
| PDF reports | CSV (Excel) only. |

Open questions for the client are in `HANDOFF.md`, items ASM-22 to ASM-29.

## 6. If something breaks

Note the user, the page, what you clicked and what you expected, and take a screenshot. With Docker, the server log is in `docker compose logs api`.
