# Requirements

**Document status:** Provisional. No requirement here is confirmed by the client yet. On 2026-11-24 the project owner asked to start building the most essential functionality; AUTH-002, ADMIN-002, ADMIN-003 and TL-002 were built using the working assumptions in [DECISIONS.md](DECISIONS.md). The same day the project owner confirmed that the earlier plan is the same project with changed requirements, so it is used where the brief is silent (DEC-017); PROD-002, INV-002, INV-003, DOC-002, DOC-003 and VISIT-002 were then built. Last updated: 2026-11-24

This file holds (1) the requirement register and (2) the [Pending Client Questions](#pending-client-questions). Other documents refer to requirement and question IDs instead of repeating the content.

## Conventions

### Status and priority

| Field | Value | Meaning |
|---|---|---|
| Status | Pending | Not yet confirmed. Implemented only where the project owner has asked for it, with assumptions recorded. |
| Status | Confirmed | Confirmed by the client or project owner. |
| Priority | MVP | Agreed for the first release. |
| Priority | Later | Agreed for a later release. |

All modules below come from the project brief. None has been prioritised individually yet, so each is shown as **MVP (provisional)** until Q-GEN-03 is answered.

`PENDING CLIENT CONFIRMATION` marks information that has not been provided. It must not be replaced by a guess.

### Requirement template

Copy this table for each new requirement. IDs are never reused or renumbered.

| Field | Value |
|---|---|
| Requirement ID | |
| Module | |
| Actor | |
| Description | |
| Permissions | |
| Preconditions | |
| Main workflow | |
| Data required | |
| Validations | |
| Edge cases | |
| Dependencies | |
| Priority (MVP / Later) | |
| Status (Confirmed / Pending) | |

The `-001` entries below are module-level placeholders. Detailed requirements will be added as `-002`, `-003` and so on.

## Module index

| ID | Module | Status |
|---|---|---|
| [AUTH-001](#auth-001) | Authentication and access | Pending |
| [ADMIN-001](#admin-001) | Employees, access permissions and settings | Pending |
| [TL-001](#tl-001) | Team leaders and team management | Pending |
| [MR-001](#mr-001) | Medical representatives | Pending |
| [AUTH-002](#auth-002) | Login and password | Built, pending confirmation |
| [ADMIN-002](#admin-002) | Employee management | Built, pending confirmation |
| [ADMIN-003](#admin-003) | Role permissions | Built, pending confirmation |
| [TL-002](#tl-002) | Team assignment | Built, pending confirmation |
| [PROD-002](#prod-002) | Product catalogue | Built, pending confirmation |
| [INV-002](#inv-002) | Batches, receiving and adjusting stock | Built, pending confirmation |
| [INV-003](#inv-003) | Expiry and low stock | Built, pending confirmation |
| [DOC-002](#doc-002) | Adding, approving and editing doctors | Built, pending confirmation |
| [DOC-003](#doc-003) | Doctor photos | Built, pending confirmation |
| [VISIT-002](#visit-002) | Visit check-in | Built, pending confirmation |
| [DOC-001](#doc-001) | Doctors | Pending |
| [VISIT-001](#visit-001) | Doctor visits | Pending |
| [TASK-001](#task-001) | Tasks | Pending |
| [TARGET-001](#target-001) | Targets | Pending |
| [ORDER-001](#order-001) | Orders | Pending |
| [BILL-001](#bill-001) | Bills | Pending |
| [PROD-001](#prod-001) | Products | Pending |
| [INV-001](#inv-001) | Inventory | Pending |
| [STOCK-001](#stock-001) | Stock distribution and sample stock | Pending |
| [DELIVERY-001](#delivery-001) | Delivery assignment and tracking | Pending |
| [REPORT-001](#report-001) | Sales and operational reports | Pending |
| [OFFER-001](#offer-001) | Offers and schemes | Pending |

## Requirement register

### AUTH-001

| Field | Value |
|---|---|
| Requirement ID | AUTH-001 |
| Module | Authentication and access |
| Actor | All actors |
| Description | Users log in to one shared web application and see the dashboard, pages, data and actions allowed by their assigned roles and permissions. |
| Permissions | Each user's access is limited by role, permission and data visibility. Details: PENDING CLIENT CONFIRMATION (Q-ACT-05, Q-ACT-06) |
| Preconditions | The user has an account. How accounts are created: PENDING CLIENT CONFIRMATION (Q-AUTH-02) |
| Main workflow | Log in, then see a workspace appropriate to the user's roles and permissions. Remaining steps: PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION (Q-AUTH-01) |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | User with more than one role (Q-ACT-02); deactivated employee (Q-AUTH-04); forgotten password without a paid SMS or email service (Q-AUTH-02) |
| Dependencies | ADMIN-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### ADMIN-001

| Field | Value |
|---|---|
| Requirement ID | ADMIN-001 |
| Module | Employees, access permissions and settings |
| Actor | Admin / Superior Admin |
| Description | The highest-authority user manages the overall application: employees, roles, products, inventory, reports and settings. Admin also delegates TL permissions and authorises which employees and data a TL can access. |
| Permissions | Highest authority. Details: PENDING CLIENT CONFIRMATION (Q-ACT-01, Q-ACT-05) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION, including what "settings" covers (Q-ACT-08) |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | Employee leaves while holding doctors, tasks or stock (Q-AUTH-04) |
| Dependencies | AUTH-001, TL-001, MR-001, PROD-001, INV-001, REPORT-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### TL-001

| Field | Value |
|---|---|
| Requirement ID | TL-001 |
| Module | Team leaders and team management |
| Actor | Team Leader; Admin |
| Description | An authorised senior employee manages assigned MRs, teams, tasks, targets, visits and team performance. |
| Permissions | Delegated by Admin. A TL only accesses employees and data authorised by Admin. Details: PENDING CLIENT CONFIRMATION (Q-ACT-06, Q-ACT-07) |
| Preconditions | Admin has authorised the TL. Team structure: PENDING CLIENT CONFIRMATION (Q-TEAM-01, Q-TEAM-02) |
| Main workflow | PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION, including how performance is measured (Q-TARGET-02) |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | MR changes team (Q-TEAM-03); TL who is also an MR (Q-ACT-02) |
| Dependencies | ADMIN-001, MR-001, TASK-001, TARGET-001, VISIT-001, REPORT-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### MR-001

| Field | Value |
|---|---|
| Requirement ID | MR-001 |
| Module | Medical representatives |
| Actor | Medical Representative (MR) |
| Description | A field employee manages assigned doctors, doctor visits, tasks, orders, sales activity and relevant reports. Primarily uses a mobile device. |
| Permissions | Normally limited to the MR's own assigned doctors, visits, tasks and orders. Exceptions: PENDING CLIENT CONFIRMATION (Q-ACT-09) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION, including the meaning of "sales activity" (Q-ORDER-07) |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | Poor or no internet in the field (Q-GEN-05); reassignment (Q-DOC-04) |
| Dependencies | AUTH-001, TL-001, DOC-001, VISIT-001, TASK-001, ORDER-001, REPORT-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### AUTH-002

| Field | Value |
|---|---|
| Requirement ID | AUTH-002 |
| Module | Authentication and access |
| Actor | All actors |
| Description | Log in and out with a username and password, and change own password. |
| Permissions | None beyond an active account |
| Preconditions | Account created by an authorised employee (ADMIN-002) |
| Main workflow | Log in; if the password was set by someone else, choose a new one; see the permitted workspace |
| Data required | Username, password |
| Validations | Password of 10 to 128 characters; new password must differ |
| Edge cases | Deactivated account; repeated wrong passwords pause login for that username and address for up to 15 minutes; changing the password logs out other devices |
| Dependencies | ADMIN-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built on working assumptions, see DECISIONS.md) |

### ADMIN-002

| Field | Value |
|---|---|
| Requirement ID | ADMIN-002 |
| Module | Employees, access permissions and settings |
| Actor | Admin; others only if given the permission |
| Description | List, search, add and edit employees; assign roles; activate or deactivate; reset passwords. |
| Permissions | `employees.view`, `employees.manage` |
| Preconditions | Logged in with the permission |
| Main workflow | Add employee with a temporary password; they must change it at first login |
| Data required | Full name, username, mobile number (optional), roles, active status |
| Validations | Unique username; 10-digit Indian mobile number; at least one role |
| Edge cases | Last active Admin cannot be removed; no one changes their own roles or status; no one grants or manages more access than they hold; records are deactivated, not deleted |
| Dependencies | AUTH-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built on working assumptions, see DECISIONS.md) |

### ADMIN-003

| Field | Value |
|---|---|
| Requirement ID | ADMIN-003 |
| Module | Employees, access permissions and settings |
| Actor | Admin; others only if given the permission |
| Description | Choose what each role is allowed to do. |
| Permissions | `roles.view`, `roles.manage` |
| Preconditions | Logged in with the permission |
| Main workflow | Tick or untick permissions; changes apply immediately |
| Data required | Role, permissions |
| Validations | Only known permissions |
| Edge cases | Admin role cannot be reduced; a non-Admin cannot edit their own role or change permissions they do not hold |
| Dependencies | AUTH-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built on working assumptions, see DECISIONS.md) |

### TL-002

| Field | Value |
|---|---|
| Requirement ID | TL-002 |
| Module | Team leaders and team management |
| Actor | Admin; Team Leader |
| Description | Admin chooses the employees each TL can access. A TL sees only those employees. |
| Permissions | `teams.manage` (Admin), `team.view` (TL) |
| Preconditions | Leader holds the Team Leader role |
| Main workflow | Admin selects employees for a TL; the TL sees name, mobile number, role and status |
| Data required | Leader, member |
| Validations | Only active, non-Admin employees can be added; a TL cannot be their own member |
| Edge cases | Losing the TL role removes the team; whether an employee may have several TLs is open and not restricted (Q-TEAM-01) |
| Dependencies | ADMIN-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built on working assumptions, see DECISIONS.md) |

### PROD-002

| Field | Value |
|---|---|
| Requirement ID | PROD-002 |
| Module | Products |
| Actor | Admin; MR (view); others only if given the permission |
| Description | Add, edit, search, activate and deactivate products. MRs see active products with price and available stock. |
| Permissions | `products.view`, `products.manage` |
| Preconditions | Logged in with the permission |
| Main workflow | Add a product; change it; deactivate it when no longer offered |
| Data required | Name, pack size, code, category, description, MRP, price to doctor, GST rate, HSN, low-stock level, active |
| Validations | Name with pack size is unique; code is unique; money has at most two decimals; GST 0 to 100; HSN 4 to 8 digits |
| Edge cases | Two people adding the same product at once; price changes keep the old value in the history. Photos are not built (Q-GEN-09) |
| Dependencies | ADMIN-003 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built from the earlier plan and working assumptions) |

### INV-002

| Field | Value |
|---|---|
| Requirement ID | INV-002 |
| Module | Inventory |
| Actor | Admin; others only if given the permission |
| Description | Receive stock as batches, correct batch details, adjust quantity with a reason, and see the full stock history. |
| Permissions | `stock.view`, `stock.manage`; purchase cost needs `stock.manage` |
| Preconditions | Product exists |
| Main workflow | Receive a batch; adjust it when stock is damaged or miscounted; every change is recorded with who and when |
| Data required | Batch number, made on, expires on, quantity, purchase cost (optional), reason |
| Validations | Batch number unique within a product; expiry after manufacture; quantity never below zero; reason required for adjustments |
| Edge cases | Two people changing the same batch at once; the same request sent again after a lost connection is applied once; a mistake is corrected with another adjustment, never erased |
| Dependencies | PROD-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built from the earlier plan and working assumptions) |

### INV-003

| Field | Value |
|---|---|
| Requirement ID | INV-003 |
| Module | Inventory |
| Actor | Admin; others only if given the permission |
| Description | Show expired batches, batches expiring within 30 and 60 days, and products with low stock. |
| Permissions | `stock.view` |
| Preconditions | Batches exist |
| Main workflow | Open Expiry or the dashboard cards |
| Data required | Expiry date, quantity, low-stock level |
| Validations | Dates follow the Indian calendar day |
| Edge cases | A batch is usable up to and including its expiry date; expired stock is not counted as available; low means at or below the product level |
| Dependencies | INV-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built from the earlier plan and working assumptions) |

### DOC-002

| Field | Value |
|---|---|
| Requirement ID | DOC-002 |
| Module | Doctors |
| Actor | MR, Admin, TL |
| Description | MR adds a doctor; Admin approves or rejects with a reason and can change the MR; the TL views and edits approved doctors of their team. |
| Permissions | `doctors.own`, `doctors.team`, `doctors.manage` |
| Preconditions | MR logged in |
| Main workflow | MR submits (waiting); Admin approves, or rejects and the MR corrects and submits again |
| Data required | Name, clinic, mobile, city; optional speciality, WhatsApp, email, address, area, pincode, location; 4 photos; consent |
| Validations | Required fields, 10-digit mobile, 6-digit pincode, consent, all 4 photos |
| Edge cases | Admin cannot approve details changed since they opened them; two people saving at once: the second is told; the same request sent twice adds one doctor; MR edits only until approval; leaving a team ends TL access at once. Duplicate doctors are not detected (Q-DOC-05) |
| Dependencies | ADMIN-003, TL-002, DOC-003 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built from owner answers, the earlier plan and working assumptions) |

### DOC-003

| Field | Value |
|---|---|
| Requirement ID | DOC-003 |
| Module | Doctors |
| Actor | MR, TL, Admin |
| Description | Four photos per doctor: doctor, clinic, visiting card, other. |
| Permissions | Whoever may see the doctor may see its photos |
| Preconditions | May add or edit the doctor |
| Main workflow | Choose or take a photo; the phone makes it small; it uploads; retry if the connection fails |
| Data required | JPEG, at most 1 MB, normally under 300 KB |
| Validations | Real JPEG only; a photo can be used once and only by its uploader |
| Edge cases | Unused uploads and replaced photos are deleted after a day; at most 40 unused uploads per person; hidden camera data is removed; the form survives a page reload |
| Dependencies | DOC-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built from owner answers, the earlier plan and working assumptions) |

### DOC-001

| Field | Value |
|---|---|
| Requirement ID | DOC-001 |
| Module | Doctors |
| Actor | MR (assigned doctors); other actors: PENDING CLIENT CONFIRMATION (Q-DOC-01) |
| Description | Manage doctor records and the assignment of doctors to MRs. |
| Permissions | An MR normally accesses their own assigned doctors. Other access: PENDING CLIENT CONFIRMATION (Q-DOC-01) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION (Q-DOC-01, Q-DOC-02) |
| Data required | PENDING CLIENT CONFIRMATION (Q-DOC-03) |
| Validations | PENDING CLIENT CONFIRMATION (Q-DOC-05) |
| Edge cases | Duplicate doctor (Q-DOC-05); reassignment and history (Q-DOC-04) |
| Dependencies | MR-001, TL-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### VISIT-001

| Field | Value |
|---|---|
| Requirement ID | VISIT-001 |
| Module | Doctor visits |
| Actor | MR; TL (manages visits of assigned MRs) |
| Description | Manage MR visits to doctors. |
| Permissions | MR: normally own visits. TL: within Admin-authorised data. Details: PENDING CLIENT CONFIRMATION |
| Preconditions | PENDING CLIENT CONFIRMATION, including whether an MR can visit an unassigned doctor (Q-ACT-09) |
| Main workflow | PENDING CLIENT CONFIRMATION (Q-VISIT-01, Q-VISIT-03) |
| Data required | PENDING CLIENT CONFIRMATION (Q-VISIT-02) |
| Validations | PENDING CLIENT CONFIRMATION (Q-VISIT-04, Q-VISIT-05) |
| Edge cases | Backdated or edited visits (Q-VISIT-05); samples given during a visit (Q-STOCK-03) |
| Dependencies | DOC-001, MR-001, TL-001, STOCK-001 (if samples are recorded with visits) |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### VISIT-002

| Field | Value |
|---|---|
| Requirement ID | VISIT-002 |
| Module | Doctor visits |
| Actor | MR; TL and Admin view |
| Description | MR checks in at an approved doctor assigned to them. |
| Permissions | `visits.own`, `visits.team`, `visits.view` |
| Preconditions | Doctor approved and assigned to the MR |
| Main workflow | Open the doctor, check in, choose what happened, add notes and an optional next visit date |
| Data required | Time, location and accuracy, outcome (met, not available, order taken), notes, next visit date |
| Validations | Location required; next visit not in the past |
| Edge cases | Never edited or deleted; more than 500 m from the saved clinic is pointed out to TL and Admin; past visits stay with the MR after a doctor moves; a phone can report a false location. Samples and attendance are not built |
| Dependencies | DOC-002, TL-002 |
| Priority (MVP / Later) | MVP |
| Status (Confirmed / Pending) | Pending (built from owner answers, the earlier plan and working assumptions) |

### TASK-001

| Field | Value |
|---|---|
| Requirement ID | TASK-001 |
| Module | Tasks |
| Actor | TL, MR; others: PENDING CLIENT CONFIRMATION (Q-TASK-01) |
| Description | Manage tasks. Both TL and MR are described as managing tasks, but what each may do is not defined. |
| Permissions | MR: normally own tasks. TL: within Admin-authorised data. Details: PENDING CLIENT CONFIRMATION (Q-TASK-01) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION (Q-TASK-02) |
| Data required | PENDING CLIENT CONFIRMATION |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | Overdue or reassigned tasks (Q-TASK-02) |
| Dependencies | TL-001, MR-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### TARGET-001

| Field | Value |
|---|---|
| Requirement ID | TARGET-001 |
| Module | Targets |
| Actor | TL; others: PENDING CLIENT CONFIRMATION (Q-TARGET-03) |
| Description | Manage targets and follow performance. |
| Permissions | PENDING CLIENT CONFIRMATION (Q-TARGET-03) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION (Q-TARGET-01) |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | Mid-period change of target or team (Q-TARGET-04) |
| Dependencies | TL-001, MR-001, and the module that supplies achievement data (Q-TARGET-02) |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### ORDER-001

| Field | Value |
|---|---|
| Requirement ID | ORDER-001 |
| Module | Orders |
| Actor | MR; others: PENDING CLIENT CONFIRMATION (Q-ORDER-02) |
| Description | Manage orders. |
| Permissions | MR: normally own orders. Others: PENDING CLIENT CONFIRMATION (Q-ORDER-02, Q-ORDER-03) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION (Q-ORDER-03, Q-ORDER-04) |
| Data required | PENDING CLIENT CONFIRMATION (Q-ORDER-01, Q-ORDER-05) |
| Validations | Duplicate orders must be prevented. Other rules: PENDING CLIENT CONFIRMATION |
| Edge cases | Accidental double submission; insufficient stock or partial fulfilment (Q-ORDER-06); change or cancellation (Q-ORDER-04) |
| Dependencies | MR-001, DOC-001 (if doctors are buyers), PROD-001, INV-001, BILL-001, DELIVERY-001, OFFER-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### BILL-001

| Field | Value |
|---|---|
| Requirement ID | BILL-001 |
| Module | Bills |
| Actor | PENDING CLIENT CONFIRMATION (Q-BILL-04) |
| Description | Manage bills. Whether bills are generated here or recorded from another system is not defined (Q-BILL-01). |
| Permissions | PENDING CLIENT CONFIRMATION (Q-BILL-04) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION (Q-BILL-01, Q-BILL-05) |
| Data required | PENDING CLIENT CONFIRMATION |
| Validations | No financial calculation may be assumed. PENDING CLIENT CONFIRMATION (Q-BILL-02) |
| Edge cases | Correction or cancellation after issue (Q-BILL-04); multiple bills per order (Q-BILL-05) |
| Dependencies | ORDER-001, PROD-001, OFFER-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### PROD-001

| Field | Value |
|---|---|
| Requirement ID | PROD-001 |
| Module | Products |
| Actor | Admin; others: PENDING CLIENT CONFIRMATION |
| Description | Manage products. |
| Permissions | Admin manages products. Others: PENDING CLIENT CONFIRMATION |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION (Q-PROD-01, Q-PROD-02, Q-PROD-03) |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | Discontinued product or price change affecting existing orders (Q-PROD-04) |
| Dependencies | ADMIN-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### INV-001

| Field | Value |
|---|---|
| Requirement ID | INV-001 |
| Module | Inventory |
| Actor | Admin; others: PENDING CLIENT CONFIRMATION (Q-INV-03) |
| Description | Manage inventory. |
| Permissions | Admin manages inventory. Others: PENDING CLIENT CONFIRMATION (Q-INV-03) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION (Q-INV-02, Q-INV-03) |
| Data required | PENDING CLIENT CONFIRMATION (Q-INV-01, Q-PROD-03) |
| Validations | Incorrect stock updates must be prevented. Exact rules: PENDING CLIENT CONFIRMATION (Q-INV-05) |
| Edge cases | Two users changing the same stock at once; returns, damage and expiry (Q-INV-04) |
| Dependencies | PROD-001, ORDER-001, STOCK-001, DELIVERY-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### STOCK-001

| Field | Value |
|---|---|
| Requirement ID | STOCK-001 |
| Module | Stock distribution and sample stock |
| Actor | PENDING CLIENT CONFIRMATION (Q-STOCK-01) |
| Description | Manage distribution of stock and management of sample stock. |
| Permissions | PENDING CLIENT CONFIRMATION (Q-STOCK-01) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION (Q-STOCK-01, Q-STOCK-03) |
| Data required | PENDING CLIENT CONFIRMATION (Q-STOCK-02) |
| Validations | PENDING CLIENT CONFIRMATION (Q-STOCK-03) |
| Edge cases | Quantity mismatch on receipt (Q-STOCK-01); unused samples (Q-STOCK-04) |
| Dependencies | INV-001, PROD-001, MR-001, DELIVERY-001, VISIT-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### DELIVERY-001

| Field | Value |
|---|---|
| Requirement ID | DELIVERY-001 |
| Module | Delivery assignment and tracking |
| Actor | Delivery Boy; MR or other assigner: PENDING CLIENT CONFIRMATION (Q-DELIVERY-01) |
| Description | A Delivery Boy receives stock or deliveries assigned through the MR/business workflow, confirms handover and updates delivery status. Primarily uses a mobile device. |
| Permissions | A Delivery Boy only accesses assigned deliveries and the information needed to fulfil them. Exact fields: PENDING CLIENT CONFIRMATION (Q-DELIVERY-09) |
| Preconditions | A delivery is assigned to the Delivery Boy. Other preconditions: PENDING CLIENT CONFIRMATION |
| Main workflow | Assigned, then handover confirmed, then status updated. Parties, states and approvals: PENDING CLIENT CONFIRMATION (Q-DELIVERY-02, Q-DELIVERY-03, Q-DELIVERY-04) |
| Data required | PENDING CLIENT CONFIRMATION |
| Validations | Inconsistent delivery records must be prevented. Other rules: PENDING CLIENT CONFIRMATION (Q-DELIVERY-05) |
| Edge cases | Failed, partial or returned delivery (Q-DELIVERY-06); reassignment (Q-DELIVERY-01) |
| Dependencies | ORDER-001, INV-001, STOCK-001, MR-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### REPORT-001

| Field | Value |
|---|---|
| Requirement ID | REPORT-001 |
| Module | Sales and operational reports |
| Actor | Admin, MR ("relevant reports"); TL (team performance); others: PENDING CLIENT CONFIRMATION (Q-REPORT-01) |
| Description | Provide sales and operational reports. |
| Permissions | Report data must respect the viewer's data visibility. Details: PENDING CLIENT CONFIRMATION (Q-REPORT-01) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION (Q-REPORT-01) |
| Validations | PENDING CLIENT CONFIRMATION |
| Edge cases | Historical data after team or doctor reassignment (Q-TEAM-03, Q-DOC-04) |
| Dependencies | All modules that supply reported data |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

### OFFER-001

| Field | Value |
|---|---|
| Requirement ID | OFFER-001 |
| Module | Offers and schemes |
| Actor | PENDING CLIENT CONFIRMATION (Q-OFFER-02) |
| Description | Manage offers and schemes. |
| Permissions | PENDING CLIENT CONFIRMATION (Q-OFFER-02) |
| Preconditions | PENDING CLIENT CONFIRMATION |
| Main workflow | PENDING CLIENT CONFIRMATION |
| Data required | PENDING CLIENT CONFIRMATION (Q-OFFER-01) |
| Validations | No financial calculation may be assumed. PENDING CLIENT CONFIRMATION (Q-OFFER-03) |
| Edge cases | Offer expires while an order is open (Q-OFFER-03) |
| Dependencies | PROD-001, ORDER-001, BILL-001 |
| Priority (MVP / Later) | MVP (provisional) |
| Status (Confirmed / Pending) | Pending |

## Answers taken from the earlier plan

Accepted as working answers by the project owner (DEC-017). The client may still change them.

| Question | Working answer |
|---|---|
| Q-PROD-01 | Fields as in PROD-002; each pack size is a separate product |
| Q-PROD-02 | MRP and price to doctor; MR sees both |
| Q-PROD-03 | Batch number and expiry are tracked |
| Q-INV-01 | One central stock. Stock held by MRs or Delivery Boys is new in the brief and still open |
| Q-INV-02 | Stock reduces when Admin confirms an order, earliest expiry first; cancelling a confirmed order restores it. Not built yet |
| Q-INV-03 | Admin receives and adjusts stock; no approval step |
| Q-INV-05 | Stock cannot go below zero |
| Q-DOC-01, Q-DOC-02 | MR adds a doctor, Admin approves or rejects with a reason and can reassign; one assigned MR per doctor |
| Q-VISIT-01, Q-VISIT-04 | Visits are recorded by check-in with location; no planning approval |
| Q-ORDER-01, Q-ORDER-03 | Buyer is an approved doctor; MR places, Admin confirms |
| Q-ORDER-04 | Placed, confirmed, dispatched, delivered, cancelled |
| Q-BILL-03 | Payments are recorded manually, in parts if needed, with outstanding amounts |
| Q-REPORT-02 | Excel downloads |

How TL and Delivery Boy fit into these flows is not covered by the earlier plan and stays open. The earlier plan leaves these open too: whether samples reduce stock, MR discounts, and whether prices include GST.

## Answers from the project owner

Given on 2026-11-24. On the same day the owner accepted the proposals made for the open parts.

| Question | Answer | Built |
|---|---|---|
| Q-DOC-03, Q-GEN-09 | All 4 doctor photos are compulsory | Yes |
| Q-GEN-10 | Photos are stored on our own server. Which VPS and who pays: open | Storage yes |
| Q-DOC-01, Q-DOC-06 | Admin approves. After approval the TL views and edits doctors of their own team; changes apply at once with history. TL sees visits but cannot edit them | Yes |
| Q-TL-01 | TL has no dashboard and starts on "My team". TL sees visits and order quantities, never rupee amounts, sales, profit or loss | Dashboard and visits yes; orders later |

## Pending Client Questions

Every question is `PENDING CLIENT CONFIRMATION`. When answered, record the answer here, update the affected documents and log it in [DECISIONS.md](DECISIONS.md) if it is a design decision. IDs are never reused.

**Key** marks questions that change the database, permissions or core workflow. Answer these first.

### General

| ID | Question | Key |
|---|---|---|
| Q-GEN-01 | Is there one office and stock location, or several branches or warehouses? | Key |
| Q-GEN-02 | Roughly how many users per role, doctors, products and orders per month? | |
| Q-GEN-03 | Which modules must be in the first release, and which can come later? | Key |
| Q-GEN-04 | Should screens be in English, Hindi or both? | |
| Q-GEN-05 | Must field users be able to work with poor or no internet? | Key |
| Q-GEN-06 | Is there existing data to bring in (Excel, registers, accounting software)? | |
| Q-GEN-07 | For which actions must the app keep a history of who changed what and when? | |
| Q-GEN-08 | Are notifications inside the app needed? For which events? | |
| Q-GEN-09 | Will users upload photos or files anywhere (for example bills or delivery proof)? | |
| Q-GEN-10 | Are photos stored on our own server or on Cloudinary? Whose server will be used, and who pays for it? | Key |

### Actors and permissions

| ID | Question | Key |
|---|---|---|
| Q-ACT-01 | Are "Admin" and "Superior Admin" the same role, or two levels? If two, what differs? | Key |
| Q-ACT-02 | Can one person hold more than one role (for example TL who also works as MR)? | Key |
| Q-ACT-03 | Are there other staff roles, such as store keeper or accounts? | Key |
| Q-ACT-04 | Will doctors or other customers ever log in? | Key |
| Q-ACT-05 | "Admin permissions should be configurable": does Admin configure other users' permissions, or can Admin users themselves have limited permissions, or both? | Key |
| Q-ACT-06 | Are permissions set per role, or can two people with the same role have different permissions (for example two TLs)? | Key |
| Q-TL-01 | "TL cannot see the dashboard, sales, profit or loss": is the home page itself hidden, or only business figures? Does this also cover order amounts, and sales of their own team (targets and team performance)? | Key |
| Q-ACT-07 | Can a TL add employees or pass permissions on to others? | |
| Q-ACT-08 | What should Admin be able to control under "settings"? | |
| Q-ACT-09 | An MR "normally" sees only their own data. What are the exceptions, if any? | Key |

### Login and accounts

| ID | Question | Key |
|---|---|---|
| Q-AUTH-01 | What do users log in with: phone number, email, employee code or username? | |
| Q-AUTH-02 | Who creates accounts, and who resets a forgotten password? (Paid SMS is not available.) | |
| Q-AUTH-03 | Can a user be logged in on several devices? How long should a login last? | |
| Q-AUTH-04 | When an employee leaves, what happens to their login, doctors, open tasks, orders and stock? | Key |

### Teams and territories

| ID | Question | Key |
|---|---|---|
| Q-TEAM-01 | Can an MR belong to more than one team or TL? Can a team have more than one TL? Can a TL lead several teams? | Key |
| Q-TEAM-02 | Can an MR report directly to Admin? Are there levels above TL? | Key |
| Q-TEAM-03 | When an MR changes team, does the old or new TL see the earlier records? | |
| Q-TEAM-04 | What is a territory (city, area, pin codes)? Does it control who sees what, or is it only information? | Key |
| Q-TEAM-05 | Are Delivery Boys part of a team or territory, or shared by everyone? | |

### Doctors

| ID | Question | Key |
|---|---|---|
| Q-DOC-01 | Who can add, edit, remove and assign doctors? Is approval needed? | Key |
| Q-DOC-06 | When a TL or MR edits an approved doctor, does the change apply at once or need Admin approval again? Can a TL also edit visits? Only for their own team? | Key |
| Q-DOC-02 | Is a doctor assigned to one MR or several? | Key |
| Q-DOC-03 | Which doctor details are recorded, and which are mandatory? | |
| Q-DOC-04 | When a doctor moves to another MR, who sees the past visits and orders? | |
| Q-DOC-05 | How is a duplicate doctor recognised (phone, registration number, name and clinic)? | |

### Visits

| ID | Question | Key |
|---|---|---|
| Q-VISIT-01 | Are visits planned in advance, recorded afterwards, or both? Does anyone approve the plan? | Key |
| Q-VISIT-02 | What is recorded for a visit? | |
| Q-VISIT-03 | Which statuses can a visit have, and who changes them? | |
| Q-VISIT-04 | Is proof of visit needed (location, photo)? | |
| Q-VISIT-05 | Can visits be backdated, edited or deleted? Until when and by whom? | |

### Tasks

| ID | Question | Key |
|---|---|---|
| Q-TASK-01 | Who can create, assign, edit and close tasks, and for whom? Can an MR create their own? | |
| Q-TASK-02 | Which statuses can a task have? What happens when it is overdue or reassigned? | |

### Targets

| ID | Question | Key |
|---|---|---|
| Q-TARGET-01 | What are targets based on (sales value, quantity, visits, other) and for which period? | Key |
| Q-TARGET-02 | Exactly which event counts as achievement, and how is performance calculated? | Key |
| Q-TARGET-03 | Who sets targets, for whom, and who can see them? | |
| Q-TARGET-04 | What happens if a target or team changes mid-period? | |

### Orders

| ID | Question | Key |
|---|---|---|
| Q-ORDER-01 | Who is the buyer: doctor, chemist, stockist, patient or other? | Key |
| Q-ORDER-02 | Who can place an order, and on whose behalf? | Key |
| Q-ORDER-03 | Does an order need approval? By whom, and in what cases? | Key |
| Q-ORDER-04 | What are the order statuses? When can an order be changed or cancelled, and by whom? | Key |
| Q-ORDER-05 | Where does the price come from? Can it be changed on an order? | Key |
| Q-ORDER-06 | What happens when stock is insufficient? Is partial fulfilment allowed? | |
| Q-ORDER-07 | What does an MR's "sales activity" mean besides orders? | |
| Q-ORDER-08 | What makes two orders duplicates in the business sense? | |

### Bills

| ID | Question | Key |
|---|---|---|
| Q-BILL-01 | Will this app generate bills, or only record bills made in other software? | Key |
| Q-BILL-02 | If it generates bills: what are the rules for tax, discount, rounding and bill numbering? | Key |
| Q-BILL-03 | Must the app track payments, credit or outstanding amounts? | Key |
| Q-BILL-04 | Who can create, view, correct and cancel bills? | |
| Q-BILL-05 | At which point is a bill made? Can one order have several bills, or one bill cover several orders? | |

### Products

| ID | Question | Key |
|---|---|---|
| Q-PROD-01 | Which product details are recorded? Are there pack sizes or variants, and which units? | Key |
| Q-PROD-02 | Which price types exist, and who sees them? | |
| Q-PROD-03 | Must batch number and expiry date be tracked? | Key |
| Q-PROD-04 | What happens to existing orders when a price changes or a product is discontinued? | |

### Inventory

| ID | Question | Key |
|---|---|---|
| Q-INV-01 | Where is stock held and counted: central store, MR, Delivery Boy, other? | Key |
| Q-INV-02 | At which step does stock reduce or get reserved (order, approval, bill, dispatch, delivery)? | Key |
| Q-INV-03 | How does new stock enter, and who can add or adjust stock? Is approval needed? | Key |
| Q-INV-04 | How are returns, damaged and expired stock handled? | |
| Q-INV-05 | Can stock ever go below zero? | |

### Stock distribution and samples

| ID | Question | Key |
|---|---|---|
| Q-STOCK-01 | Who issues stock to whom? Does the receiver confirm it, and what happens on a mismatch? | Key |
| Q-STOCK-02 | Is sample stock counted separately from saleable stock? Can one become the other? | Key |
| Q-STOCK-03 | How are samples given to doctors recorded? Are there limits? | |
| Q-STOCK-04 | What happens to unused samples? | |

### Delivery

| ID | Question | Key |
|---|---|---|
| Q-DELIVERY-01 | Who assigns deliveries, and who can reassign them? Can a Delivery Boy refuse? | Key |
| Q-DELIVERY-02 | Does a Delivery Boy deliver orders to buyers, move stock to MRs, or both? | Key |
| Q-DELIVERY-03 | What does "confirms handover" mean: receiving goods, giving goods, or both? Who confirms on the other side? | Key |
| Q-DELIVERY-04 | What are the delivery statuses, and who can change each? | Key |
| Q-DELIVERY-05 | Is proof of delivery needed (signature, photo, code)? | |
| Q-DELIVERY-06 | What happens on a failed, partial or returned delivery? | |
| Q-DELIVERY-07 | Does the Delivery Boy collect payment? | Key |
| Q-DELIVERY-08 | Does "delivery tracking" mean status updates only, or live location? | Key |
| Q-DELIVERY-09 | What may a Delivery Boy see (phone, address, products, amounts)? | |

### Reports

| ID | Question | Key |
|---|---|---|
| Q-REPORT-01 | Which reports does each role need, and with which filters? | |
| Q-REPORT-02 | Are printing or Excel/PDF downloads needed, and for whom? | |

### Offers and schemes

| ID | Question | Key |
|---|---|---|
| Q-OFFER-01 | What types of offers and schemes exist, and who are they for? | Key |
| Q-OFFER-02 | Who creates, approves and sees them? | |
| Q-OFFER-03 | How does each affect order quantity, price or bill, and what if it expires while an order is open? | Key |

### User interface

| ID | Question | Key |
|---|---|---|
| Q-UI-01 | Is there a logo, brand colours or a preferred look? | |
