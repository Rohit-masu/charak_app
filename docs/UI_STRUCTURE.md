# UI Structure

**Document status:** Provisional. A working theme using the landing page colours, fonts and crest is in place (DEC-014); the final design is not decided (Q-UI-01).

## Principles

- One responsive application for desktop, tablet and mobile browsers.
- MR and Delivery Boy interfaces are mobile-first. Admin and TL may use desktop more frequently.
- Navigation and actions are permission-aware. The server still enforces access.

## Provisional workspaces

Areas below reflect the actor descriptions in the brief. They are not confirmed menus. "Possible" items depend on confirmed permissions.

| Area | Admin | TL | MR | Delivery Boy |
|---|---|---|---|---|
| Dashboard | Yes | No | Yes | Yes |
| Employees and roles | Yes | Assigned MRs | Pending | Pending |
| Teams | Pending | Yes | Pending | Pending |
| Doctors | All; approve | Own team, after approval | Assigned | No |
| Visits | All | Team (view) | Own | No |
| Tasks | Pending | Yes | Own | Pending |
| Targets | Pending | Yes | Pending | Pending |
| Orders | Pending | Pending | Own | Pending |
| Bills | Pending | Pending | Pending | Pending |
| Products | Yes | Pending | Pending | Pending |
| Inventory | Yes | Pending | Pending | Pending |
| Stock distribution and samples | Pending | Pending | Pending | Pending |
| Deliveries | Pending | Pending | Pending | Assigned |
| Reports | Yes | Team performance | Relevant | Pending |
| Offers and schemes | Pending | Pending | Pending | Pending |
| Settings | Yes | Pending | Pending | Pending |

"Yes" means the brief mentions the area for that actor. Exact actions are still pending. Dashboard contents for every role: PENDING CLIENT CONFIRMATION.

## Shared interface considerations

| Element | Planning note |
|---|---|
| Navigation | Desktop sidebar; mobile-friendly navigation (pattern to be discussed) |
| Dashboard cards | Content pending |
| Tables | Filters and search; a readable layout on small screens |
| Forms | Clear labels and validation messages; comfortable touch targets on mobile |
| Status badges | Built from confirmed workflow states; not colour alone |
| Loading, empty and error states | Required on every data screen |
| Confirmation dialogs | For important or irreversible actions |
| Permission-aware display | Unavailable pages and actions are not offered |

## Screen inventory

| Screen | Path | Shown to | Requirement | Status |
|---|---|---|---|---|
| Log in | any, when logged out | Everyone | AUTH-002 | Built |
| Set or change password | `/change-password` | Logged-in users | AUTH-002 | Built |
| Dashboard | `/` | `dashboard.view`; others start on their first page | AUTH-001 | Built; contents grow with modules |
| Doctors | `/doctors` | Any doctor permission | DOC-002 | Built |
| Add or edit doctor | `/doctors/new`, `/doctors/:id/edit` | Whoever may add or edit | DOC-002, DOC-003 | Built |
| Doctor | `/doctors/:id` | Any doctor permission | DOC-002, VISIT-002 | Built |
| Visits | `/visits` | Any visit permission | VISIT-002 | Built |
| Employees | `/employees` | `employees.view` or `employees.manage` | ADMIN-002 | Built |
| Teams | `/teams` | `teams.manage` | TL-002 | Built |
| Roles | `/roles` | `roles.view` or `roles.manage` | ADMIN-003 | Built |
| My team | `/my-team` | `team.view` | TL-002 | Built |
| Products | `/products` | Any product or stock permission | PROD-002 | Built |
| Product stock | `/products/:id` | `stock.view` or `stock.manage` | INV-002 | Built |
| Expiry | `/expiry` | `stock.view` or `stock.manage` | INV-003 | Built |

Navigation: sidebar on desktop; on phones and tablets a bottom bar with the first four items and a menu for the rest.

Other screens: PENDING CLIENT CONFIRMATION
