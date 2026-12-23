# Project Context

**Source:** Project initialization brief. Last updated: 2026-11-23

## Overview

Charak Ayurveda needs an internal business management and field-sales web application for its Ayurveda business. It will be a realistic, maintainable system for a small business.

It is a **single web application**. There are no separate applications for Admin, TL, MR or Delivery Boy. Users log in and see dashboards, pages, data and actions according to their assigned roles and permissions.

## Areas to be managed

- Employees and access permissions
- Team leaders and team management
- Medical representatives (MRs)
- Doctors and doctor visits
- Tasks and targets
- Orders and bills
- Products and inventory
- Stock distribution and sample stock
- Delivery assignments and delivery tracking
- Sales and operational reports
- Offers and schemes

See [REQUIREMENTS.md](REQUIREMENTS.md) for the provisional register.

## Initial actors

| Actor | Summary | Expected device |
|---|---|---|
| Admin / Superior Admin | Highest authority; manages the overall application | Desktop more frequently |
| Team Leader (TL) | Manages assigned MRs, teams and team performance under delegated permissions | Desktop more frequently |
| Medical Representative (MR) | Field employee handling doctors, visits, tasks, orders and sales activity | Primarily mobile |
| Delivery Boy | Receives assigned stock or deliveries, confirms handover, updates status | Primarily mobile |

Final features and permissions are not confirmed. See [ACTORS_AND_PERMISSIONS.md](ACTORS_AND_PERMISSIONS.md).

## Preferred technology stack

| Area | Choice |
|---|---|
| Frontend | React + TypeScript + Vite |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL (primary source of truth) |
| ORM | Prisma |
| UI | Tailwind CSS + shadcn/ui |
| Validation | Zod |
| Charts | Recharts |
| Icons | Lucide |
| Authentication | Secure cookie-based authentication/session approach |
| Version control | Git |

## Constraints

- Free, open-source technologies only. No paid software or API may be required for development.
- The initial MVP excludes Redis, paid APIs, AWS, Firebase, paid SaaS, WhatsApp Business API and unnecessary external services.
- The architecture must suit a future Linux VPS deployment. Deployment itself is not implemented yet.
- No microservices, unnecessary libraries or overengineering.
- Responsive web application for desktop, tablet and mobile browsers.
- Permission restrictions are considered from the beginning.

Scope boundaries are in [SCOPE_AND_EXCLUSIONS.md](SCOPE_AND_EXCLUSIONS.md).

## Working method

1. The project owner provides actors, features and workflows progressively, in Hinglish or English.
2. For each feature, document: business requirement, actor, permissions and data access, workflow and states, data, validations and edge cases, dependencies, and open questions.
3. Update every affected document and check consistency.
4. Begin implementation only after explicit approval.

## Glossary

| Term | Meaning |
|---|---|
| MR | Medical Representative |
| TL | Team Leader |
| MVP | First release scope |
| Workspace | The pages and actions shown to a user within the single application |

Business terms such as territory, scheme, sample and handover will be added when defined by the client.
