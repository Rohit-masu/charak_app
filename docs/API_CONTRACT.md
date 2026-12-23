# API Contract

**Document status:** The foundation endpoints are built. Other areas are planning level only.

## Direction

| Topic | Planning position | Basis |
|---|---|---|
| Server | One Express + TypeScript backend | Brief |
| Authentication | Secure cookie-based authentication/session approach | Brief |
| Input validation | Zod on the server for every request | Brief (library); scope proposed in DEC-011 |
| Authorisation | Permission and data visibility checked on the server | Proposed in DEC-010 |
| Style | JSON over HTTP, resource-based | Proposed in DEC-011 |
| Errors | One consistent error format, without internal details | Proposed in DEC-011 |
| Lists | Paged, with filters and search | Proposed in DEC-011 |
| Repeat submission | Protected for actions such as placing an order | Brief (duplicate prevention) |
| Cross-site request protection | Required because cookies are used | Proposed in DEC-011 |

## Candidate API areas

AUTH, ADMIN, TL, MR, DOC, VISIT, TASK, TARGET, ORDER, BILL, PROD, INV, STOCK, DELIVERY, REPORT and OFFER. Each area will be planned after its requirements are confirmed.

## Endpoint template

| Field | Value |
|---|---|
| Method and path | |
| Requirement ID | |
| Required permission | |
| Data visibility rule | |
| Request | |
| Response | |
| Validations | |
| Errors | |
| Side effects / transaction | |
| Status | |

## Endpoints

Errors are returned as `{ "error": { "code", "message", "fields"? } }`. Requests that change data must come from `APP_ORIGIN`. Until a required password change is done, everything except `/api/auth` is refused.

| Method and path | Permission | Purpose |
|---|---|---|
| GET `/api/health` | None | Server and database check |
| POST `/api/auth/login` | None | Log in |
| POST `/api/auth/logout` | None | Log out |
| GET `/api/auth/me` | None | Current user, or null |
| POST `/api/auth/change-password` | Logged in | Change own password |
| GET `/api/employees` | `employees.view`, `employees.manage` or `teams.manage` | List employees |
| POST `/api/employees` | `employees.manage` | Add employee |
| PUT `/api/employees/:id` | `employees.manage` | Edit name, mobile number and roles |
| PUT `/api/employees/:id/status` | `employees.manage` | Activate or deactivate |
| POST `/api/employees/:id/reset-password` | `employees.manage` | Set a temporary password |
| GET `/api/roles` | `roles.view`, `roles.manage` or `employees.manage` | List roles and permissions |
| PUT `/api/roles/:id/permissions` | `roles.manage` | Change the permissions of a role |
| GET `/api/teams` | `teams.manage` | List all teams |
| PUT `/api/teams/:leaderId` | `teams.manage` | Set the employees of a TL |
| GET `/api/teams/mine` | `team.view` | Own assigned employees |
| GET `/api/products` | Any product or stock permission | List products with available stock; inactive products and expiry only for office permissions |
| POST `/api/products` | `products.manage` | Add product |
| PUT `/api/products/:id` | `products.manage` | Edit product |
| GET `/api/stock/expiry` | `stock.view` or `stock.manage` | Expired batches and those expiring within 60 days |
| GET `/api/stock/products/:id` | `stock.view` or `stock.manage` | Product with its batches |
| GET `/api/stock/products/:id/movements` | `stock.view` or `stock.manage` | Stock history, 50 at a time |
| POST `/api/stock/batches` | `stock.manage` | Receive stock (with `requestId`) |
| PUT `/api/stock/batches/:id` | `stock.manage` | Correct batch details |
| POST `/api/stock/batches/:id/adjust` | `stock.manage` | Adjust quantity (with `requestId`) |
| POST `/api/photos` | Any doctor permission | Upload a JPEG; returns its id |
| GET `/api/photos/:id` | Any doctor permission | Photo of a visible doctor, or own unused upload |
| GET `/api/doctors` | Any doctor permission | Visible doctors; search, status, MR, page |
| POST `/api/doctors` | `doctors.own` | Add doctor (with `requestId`) |
| GET `/api/doctors/mrs` | `doctors.team`, `doctors.manage`, `visits.team` or `visits.view` | MRs the user may choose |
| GET `/api/doctors/:id` | Any doctor permission | Details and what the user may do |
| PUT `/api/doctors/:id` | Any doctor permission, if allowed for this doctor | Edit (with `version`) |
| POST `/api/doctors/:id/decision` | `doctors.manage` | Approve or reject (with `version`) |
| PUT `/api/doctors/:id/mr` | `doctors.manage` | Change MR (with `version`) |
| GET `/api/visits` | Any visit permission | Visible visits; MR, doctor, dates, page |
| POST `/api/visits` | `visits.own` | Check in (with `requestId`) |

Doctors, visits and stock history are paged.

Other areas: PENDING CLIENT CONFIRMATION
