# Database Design

**Document status:** The foundation tables are built. Everything else is planning level only.

PostgreSQL is the primary source of truth, accessed through Prisma.

## Built tables

Source of truth: `backend/prisma/schema.prisma`.

| Table | Purpose | Key rules |
|---|---|---|
| `users` | Employees who log in | Unique username; deactivated, not deleted |
| `roles` | ADMIN, TL, MR, DELIVERY | Unique key |
| `role_permissions` | Permissions of a role | One row per role and permission; none for ADMIN, which always holds all |
| `user_roles` | Roles of a user | Allows several roles (Q-ACT-02) |
| `team_assignments` | Employees a TL can access | One row per leader and member; number of leaders not limited (Q-TEAM-01) |
| `sessions` | Logins | Only a hash of the cookie token is stored |
| `audit_logs` | Who changed employees, roles and teams | Written in the same transaction; never contains passwords |
| `products` | Catalogue | Name with pack size unique regardless of letter case; exact money; deactivated, not deleted |
| `product_batches` | Batches and current quantity | Batch number unique within a product; quantity cannot be negative; expiry after manufacture |
| `stock_movements` | Every stock change | Append-only; sum per batch equals its quantity; each request applied once |
| `doctors` | Doctors and their approval | Version increases with each change; reason exists only when rejected; each request applied once |
| `photos` | Photo records; the image is a file named after the id | One photo of each kind per doctor |
| `visits` | Check-ins | Never changed; each request applied once |

Who may see which doctor, photo or visit is defined once, in `backend/src/lib/access.ts`. Photo files are in `UPLOAD_DIR`; back them up together with the database.

Every quantity change goes through `backend/src/lib/stock.ts`, which locks the batch and records the movement in one transaction. Orders, samples and returns must use it too.

## Candidate data areas

These are subjects mentioned in the brief, not final tables.

| Data area | Requirement | Must be known before design |
|---|---|---|
| Users, roles and permissions | AUTH-001, ADMIN-001 | Q-ACT-01, Q-ACT-02, Q-ACT-05, Q-ACT-06 |
| Teams and territories | TL-001 | Q-TEAM-01, Q-TEAM-02, Q-TEAM-04 |
| Doctors and assignments | DOC-001 | Q-DOC-02, Q-DOC-03, Q-DOC-05 |
| Visits | VISIT-001 | Q-VISIT-01, Q-VISIT-02, Q-VISIT-03 |
| Tasks | TASK-001 | Q-TASK-01, Q-TASK-02 |
| Targets | TARGET-001 | Q-TARGET-01, Q-TARGET-02 |
| Products | PROD-001 | Q-PROD-01, Q-PROD-02, Q-PROD-03 |
| Inventory, distribution and samples | INV-001, STOCK-001 | Q-GEN-01, Q-INV-01, Q-INV-02, Q-STOCK-02 |
| Orders | ORDER-001 | Q-ORDER-01, Q-ORDER-03, Q-ORDER-04, Q-ORDER-05 |
| Bills | BILL-001 | Q-BILL-01, Q-BILL-02, Q-BILL-03, Q-BILL-05 |
| Deliveries | DELIVERY-001 | Q-DELIVERY-02, Q-DELIVERY-03, Q-DELIVERY-04 |
| Offers and schemes | OFFER-001 | Q-OFFER-01, Q-OFFER-03 |

## Integrity goals

| Goal | Planning consideration |
|---|---|
| Prevent duplicate orders | Guard against repeated submission of the same request. Business-level duplicate rule pending (Q-ORDER-08). |
| Prevent incorrect stock updates | Apply each stock change in a database transaction that is safe under simultaneous use. When stock changes is pending (Q-INV-02). |
| Prevent inconsistent delivery records | Allow only confirmed status transitions, and save related changes together. States pending (Q-DELIVERY-04). |
| Audit history for important actions | Which actions need history is pending (Q-GEN-07). |

## Design checklist

Work through this once requirements are sufficiently defined.

- [ ] Entities and relationships
- [ ] Normalized schema
- [ ] Primary and foreign keys
- [ ] Unique constraints
- [ ] Indexes
- [ ] Enum/status types (from confirmed workflows only)
- [ ] Transaction requirements
- [ ] Audit history
- [ ] Deletion or deactivation rules
