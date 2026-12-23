# Actors and Permissions

**Document status:** Provisional. Actor entries record only statements from the project brief. Built permissions are listed in the matrix and can be changed by Admin.

## Actors

### Admin / Superior Admin

- **Description:** Highest-authority user who manages the overall business application, employees, roles, products, inventory, reports and settings.
- **Known access rules:** Delegates TL permissions and authorises the employees and data a TL can access. Admin permissions should be configurable where required.
- **Detailed permissions:** PENDING CLIENT CONFIRMATION
- **Open questions:** Q-ACT-01, Q-ACT-05, Q-ACT-08

### Team Leader (TL)

- **Description:** Authorised senior employee who manages assigned MRs, teams, tasks, targets, visits and team performance.
- **Known access rules:** Permissions are delegated by Admin. Only accesses employees and data authorised by Admin.
- **Detailed permissions:** PENDING CLIENT CONFIRMATION
- **Restrictions (project owner, 2026-11-24):** Cannot see the dashboard, sales, profit, loss or rupee amounts. Order quantities are allowed.
- **Doctors and visits (project owner, 2026-11-24):** Views and edits approved doctors of own team. Views visits of own team.
- **Open questions:** Q-ACT-02, Q-ACT-06, Q-ACT-07, Q-TEAM-01, Q-TEAM-02

### Medical Representative (MR)

- **Description:** Field employee who manages assigned doctors, doctor visits, tasks, orders, sales activity and relevant reports.
- **Known access rules:** Normally accesses own assigned doctors, visits, tasks and orders.
- **Detailed permissions:** PENDING CLIENT CONFIRMATION
- **Open questions:** Q-ACT-02, Q-ACT-09, Q-DOC-01, Q-ORDER-02

### Delivery Boy

- **Description:** Employee who receives stock or deliveries assigned through the MR/business workflow, confirms handover and updates delivery status.
- **Known access rules:** Only accesses assigned deliveries and the information needed to fulfil them.
- **Detailed permissions:** PENDING CLIENT CONFIRMATION
- **Open questions:** Q-ACT-02, Q-TEAM-05, Q-DELIVERY-01, Q-DELIVERY-03, Q-DELIVERY-09

Whether other actors exist or external parties log in: PENDING CLIENT CONFIRMATION (Q-ACT-03, Q-ACT-04).

## Permission concepts

These are distinct and must not be merged into one "role" check.

| Concept | Question it answers | Status |
|---|---|---|
| Role | What kind of user is this? | Four initial actors; final list pending |
| Permission | Which actions may the user perform? | Pending |
| Data visibility | Which records may the action apply to? | Pending |
| Assigned team | Which employees are under this user? | Pending (Q-TEAM-01, Q-TEAM-02) |
| Assigned territory | Which area is the user responsible for? | Pending (Q-TEAM-04) |
| Individual ownership | Which records belong to this user? | Pending (Q-DOC-02, Q-ACT-09) |

## Security principles

Proposed in DEC-010; business access is not decided here.

1. Access is denied unless explicitly granted.
2. The server checks both permission and data visibility on every request. Hiding a menu item is not security.
3. Lists, searches, reports and downloads use the same visibility rules as detail pages.
4. No user can grant themselves additional access.

## Permission matrix

Starting values for the foundation. Admin can change every column except Admin.

| Permission | Admin | TL | MR | Delivery Boy | Data visibility | Requirement |
|---|---|---|---|---|---|---|
| `employees.view` | Yes | No | No | No | All employees | ADMIN-002 |
| `employees.manage` | Yes | No | No | No | Sees all; changes only employees with no more access than the user | ADMIN-002 |
| `roles.view` | Yes | No | No | No | All roles | ADMIN-003 |
| `roles.manage` | Yes | No | No | No | Permissions the user holds | ADMIN-003 |
| `teams.manage` | Yes | No | No | No | All teams | TL-002 |
| `team.view` | Yes | Yes | No | No | Own assigned employees | TL-002 |
| `dashboard.view` | Yes | No | Yes | Yes | Only figures the other permissions allow | AUTH-001 |
| `doctors.own` | Yes | No | Yes | No | Doctors assigned to the user | DOC-002 |
| `doctors.team` | Yes | Yes | No | No | Approved doctors of own team | DOC-002 |
| `doctors.manage` | Yes | No | No | No | All doctors | DOC-002 |
| `visits.own` | Yes | No | Yes | No | Own visits | VISIT-002 |
| `visits.team` | Yes | Yes | No | No | Visits of own team | VISIT-002 |
| `visits.view` | Yes | No | No | No | All visits | VISIT-002 |
| `products.view` | Yes | No | Yes | No | Active products, prices and available stock | PROD-002 |
| `products.manage` | Yes | No | No | No | All products | PROD-002 |
| `stock.view` | Yes | No | No | No | All batches and history, without purchase cost | INV-002, INV-003 |
| `stock.manage` | Yes | No | No | No | All batches and history, with purchase cost | INV-002 |

Permissions of other modules: PENDING CLIENT CONFIRMATION
