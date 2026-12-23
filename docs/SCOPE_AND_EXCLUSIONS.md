# Scope and Exclusions

**Document status:** Provisional. The MVP boundary is not agreed (Q-GEN-03).

## MVP (provisional)

Every area named in the brief is an MVP candidate until prioritised:

- Login and role/permission-based access
- Employees and access permissions
- Team leaders and team management
- Medical representatives
- Doctors and doctor visits
- Tasks and targets
- Orders and bills
- Products and inventory, with batch and expiry tracking
- Stock distribution and sample stock
- Delivery assignments and delivery tracking
- Sales and operational reports
- Offers and schemes
- Responsive use on desktop, tablet and mobile browsers

Listing an area does not confirm any specific feature within it.

## Future scope

| Item | Basis |
|---|---|
| Deployment on a Linux VPS | The brief says the architecture must suit it, but it is not to be implemented yet |

Other items are moved here only when the project owner decides so.

## Excluded from the initial MVP

- Redis
- Paid APIs, paid software and paid SaaS
- AWS
- Firebase
- WhatsApp Business API
- Unnecessary external services
- Microservices
- Separate applications per role

## Scope not decided

These appear in, or follow from, the brief's wording but are not agreed. They are neither included nor excluded.

| Topic | Question |
|---|---|
| Bill generation versus bill recording; tax rules | Q-BILL-01, Q-BILL-02 |
| Payments, credit and outstanding amounts | Q-BILL-03 |
| Payment collection on delivery | Q-DELIVERY-07 |
| Live location tracking (visits record a location only at check-in) | Q-DELIVERY-08 |
| Attendance (start and end of day), from the earlier plan | Project owner |
| Working without internet | Q-GEN-05 |
| Multiple branches or warehouses | Q-GEN-01 |
| Logins for doctors or customers | Q-ACT-04 |
| Importing existing data | Q-GEN-06 |
| Notifications inside the app | Q-GEN-08 |
| File uploads other than doctor photos | Q-GEN-09 |
| Printing and Excel/PDF downloads | Q-REPORT-02 |
| Hindi interface | Q-GEN-04 |

## Implementation status

The project owner asked on 2026-11-24 to start building the most essential functionality. Built: AUTH-002, ADMIN-002, ADMIN-003, TL-002, PROD-002, INV-002, INV-003, DOC-002, DOC-003 and VISIT-002. Modules with unanswered Key questions are not built yet. Deployment is not implemented.
