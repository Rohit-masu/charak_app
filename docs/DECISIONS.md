# Decisions

Records project decisions, working assumptions and conflicts. IDs are never reused. A changed decision is marked *Superseded* and linked to its replacement.

## Decisions given in the brief

| ID | Decision | Date | Status |
|---|---|---|---|
| DEC-001 | Single web application for all roles; TL and Delivery Boy are workspaces within it | 2026-11-23 | Accepted |
| DEC-002 | Preferred stack as listed in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | 2026-11-23 | Accepted |
| DEC-003 | PostgreSQL is the primary source of truth | 2026-11-23 | Accepted |
| DEC-004 | Free, open-source tools only; no Redis or external services listed as excluded in [SCOPE_AND_EXCLUSIONS.md](SCOPE_AND_EXCLUSIONS.md) | 2026-11-23 | Accepted |
| DEC-005 | No microservices | 2026-11-23 | Accepted |
| DEC-006 | Documentation first; no implementation without explicit approval | 2026-11-23 | Accepted; building of essential functionality requested on 2026-11-24 (DEC-013) |
| DEC-007 | Permission restrictions considered from the beginning; final architecture after requirements | 2026-11-23 | Accepted |
| DEC-008 | MR and Delivery Boy interfaces are mobile-first | 2026-11-23 | Accepted |
| DEC-013 | Start building, with `frontend/` and `backend/` in separate folders; the landing page is already made | 2026-11-24 | Accepted |
| DEC-017 | The earlier plan in `~/charak` is the same project with changed requirements. It is a requirement source where the brief is silent; the brief wins where they differ | 2026-11-24 | Accepted |
| DEC-018 | Photos are stored on our own server, outside the public folder, shown only after a permission check. Off-server backups are needed before going live | 2026-11-24 | Accepted |
| DEC-020 | TL rules: no dashboard; visits and order quantities but no rupee amounts; edits approved doctors of own team at once, with history; visits are view-only | 2026-11-24 | Accepted |

## Proposed decisions

These need the project owner's approval.

| ID | Proposal | Reason | Status |
|---|---|---|---|
| DEC-009 | Additional ID prefixes TASK, TARGET, BILL, PROD, STOCK and OFFER | The brief's examples do not cover every module | Proposed |
| DEC-010 | Access denied by default; permission and data visibility checked separately on the server for every request | Supports restricted access and future changes without fixing business permissions | Proposed; used in the foundation |
| DEC-011 | API conventions listed as proposed in [API_CONTRACT.md](API_CONTRACT.md) | Consistency and security | Proposed; used in the foundation except paging |
| DEC-012 | Server-side sessions stored in PostgreSQL | Redis is excluded | Proposed; used in the foundation |
| DEC-014 | Working theme taken from the landing page palette, fonts and crest | Consistent branding; easy to change in `frontend/src/index.css` | Proposed; used in the foundation |
| DEC-015 | Additional libraries: React Router (pages), TanStack Query (server data), Radix UI and the small helpers used by shadcn-style components, Fontsource fonts, tsx (development) | Needed by the preferred stack, or avoids hand-written equivalents | Proposed; used in the foundation |
| DEC-016 | Prisma kept on stable 7.x | The `latest` version on 2026-11-23 was a release candidate | Proposed; used in the foundation |
| DEC-019 | Use the smallest suitable VPS and one account in the client's name for the live system | Small load; ownership stays clear | Proposed |

## Working assumptions

ASM-01 to ASM-04 only organise the documents. ASM-05 onwards are used in the built foundation and can be changed.

| ID | Assumption | Confirm through |
|---|---|---|
| ASM-01 | All modules in the brief are treated as MVP candidates | Q-GEN-03 |
| ASM-02 | The four listed actors are the only ones known so far, not the final list | Q-ACT-03 |
| ASM-03 | "Admin / Superior Admin" is kept as one actor entry without deciding if it is one role or two | Q-ACT-01 |
| ASM-04 | Tasks and targets, orders and bills, and products and inventory have separate requirement IDs; this is not a decision about separate screens or tables | Project owner review |
| ASM-05 | Employees log in with a username | Q-AUTH-01 |
| ASM-06 | Admin, or someone given the permission, creates accounts and resets passwords with a temporary password | Q-AUTH-02 |
| ASM-07 | A login lasts 7 days without use, and several devices are allowed | Q-AUTH-03 |
| ASM-08 | Permissions are set per role. An employee may hold several roles; individual permissions are not built | Q-ACT-02, Q-ACT-06 |
| ASM-09 | Deactivation blocks login and keeps records. Handing over doctors, orders and stock is not decided | Q-AUTH-04 |
| ASM-10 | A TL sees name, mobile number, role and status of assigned employees | Q-ACT-06 |
| ASM-11 | History is kept for employee, role and team changes | Q-GEN-07 |
| ASM-12 | MRs see price, MRP and available stock; TL and Delivery Boy see no products unless Admin allows it | Q-PROD-02 |
| ASM-13 | A batch is usable up to and including its expiry date; expired stock is not available | Project owner review |
| ASM-14 | Low stock means at or below the level set on the product, 10 unless changed | Project owner review |
| ASM-15 | GST rate is stored only. No tax or discount is calculated yet | Q-BILL-02 |
| ASM-16 | A batch number can be received once per product; more of the same batch is added with an adjustment | Project owner review |
| ASM-17 | Required for a doctor: name, clinic, mobile, city, 4 photos, consent. Other details optional | Q-DOC-03 |
| ASM-18 | A TL sees a doctor only after approval. An MR cannot edit after approval | Project owner review |
| ASM-19 | More than 500 m from the clinic counts as far; shown to TL and Admin, not blocked | Q-VISIT-04 |
| ASM-20 | Visits belong to the MR who made them; a new MR does not see earlier visits | Q-DOC-04 |
| ASM-21 | Map links open OpenStreetMap; no map service is built in | Project owner review |

## Conflicts and ambiguities

| ID | Issue | Confirm through |
|---|---|---|
| CON-01 | "Admin / Superior Admin" may mean one role or two levels | Q-ACT-01 |
| CON-02 | "Admin permissions should be configurable" may mean permissions managed by Admin or limits on Admin, while Admin is also the highest authority | Q-ACT-05 |
| CON-03 | TL permissions are delegated by Admin, so a single fixed TL role may not be sufficient | Q-ACT-06 |
| CON-04 | TL is a senior employee and may also do MR work; how their own records relate to the team's is undefined | Q-ACT-02 |
| CON-05 | TL and MR both "manage" tasks with no division of authority | Q-TASK-01 |
| CON-06 | Orders are in scope but the buyer is not identified | Q-ORDER-01 |
| CON-07 | Bills have no responsible actor and may be generated or only recorded | Q-BILL-01, Q-BILL-04 |
| CON-08 | Delivery Boy receives "stock or deliveries", which may be two different workflows | Q-DELIVERY-02 |
| CON-09 | "Assigned through the MR/business workflow" does not say who assigns | Q-DELIVERY-01 |
| CON-10 | Handover is undefined (receiving, giving or both) | Q-DELIVERY-03 |
| CON-11 | Territory appears in permission planning but not in the list of managed areas | Q-TEAM-04 |
| CON-12 | Stock distribution and offers have no responsible actor | Q-STOCK-01, Q-OFFER-02 |
| CON-13 | "Delivery tracking" may mean status or live location | Q-DELIVERY-08 |
| CON-14 | Field use on mobile may need to tolerate poor internet; a web application normally needs a connection | Q-GEN-05 |
| CON-15 | An earlier plan in `~/charak` (`CHARAK_APP_PLAN.md`) specifies Supabase instead of Express, and two roles (Admin, MR). The brief in this project is newer and was followed | Resolved by DEC-017 |
| CON-16 | The earlier plan, based on a signed client proposal, has no TL or Delivery Boy and does not include targets or offers in its feature list. The brief includes them | Resolved by DEC-017: requirements changed |
| CON-17 | The earlier plan already describes doctor approval, orders, batches, expiry and payments. It is not yet accepted as a requirement source here | Resolved by DEC-017 |
| CON-18 | The earlier plan expects static hosting without Node.js. Express and PostgreSQL need a VPS | Project owner |
| CON-19 | The brief says a TL manages targets and team performance, but a TL may not see sales | Resolved by DEC-020: quantities, not rupees |
| CON-20 | Cloudinary is an external service, and the brief excludes unnecessary external services | Resolved by DEC-018 |
