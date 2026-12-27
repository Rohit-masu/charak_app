# Charak Ayurveda Web Application

Internal business management and field-sales web application for Charak Ayurveda: one application in which Admin, Team Leaders, Medical Representatives and Delivery Boys each see what their roles and permissions allow.

**Current phase:** Built so far: login, permissions, employees, teams, products, stock, expiry, doctors and visits. Business modules are built one by one as their requirements are confirmed.

| Folder | Contents |
|---|---|
| `frontend/` | React + TypeScript + Vite |
| `backend/` | Express + TypeScript + Prisma, PostgreSQL |
| `docs/` | Requirements and design |

The public landing page is a separate project.

## Quick test with Docker

Needs Docker Desktop (Windows / Mac) or Docker Engine (Linux). Nothing else is installed on the machine.

```bash
cp .env.docker.example .env      # local-test values, with demo data on
docker compose up --build        # first build takes a few minutes
```

Open http://localhost:8080. With `DEMO_DATA=1` the users are `admin`, `ravi` (MR), `amit` (MR) and `sunita` (Team Leader), password `Demo@2026pass`.
Without demo data, log in as `admin` with `ADMIN_PASSWORD`; a new password is asked at first login.

Stop with `docker compose down`. The data stays in Docker volumes; `docker compose down -v` deletes it and starts clean.

To try the public website with this app's content, run the website with `VITE_CMS_URL=http://localhost:8080`.

Location (attendance, visit check-in) works on `localhost` but not on `http://<computer IP>` from a phone: browsers allow it only over HTTPS. Test the phone flows after hosting with HTTPS.

## First-time setup (Ubuntu / WSL)

Needs Node.js 22.18 or newer.

```bash
# 1. PostgreSQL (choose your own password and use it in step 2)
sudo apt update && sudo apt install -y postgresql
sudo -u postgres psql -c "CREATE ROLE charak LOGIN CREATEDB PASSWORD 'choose-a-password'"
sudo -u postgres createdb -O charak charak_dev

# 2. Backend
cd ~/charak-app/backend
cp .env.example .env        # set the password in DATABASE_URL, and SEED_ADMIN_PASSWORD
npm install
npm run db:generate
npm run db:deploy           # creates the tables
npm run db:seed             # creates the roles and the first Admin

# 3. Frontend
cd ~/charak-app/frontend
cp .env.example .env
npm install
```

## Run

In two terminals:

```bash
cd ~/charak-app/backend && npm run dev
cd ~/charak-app/frontend && npm run dev
```

Open http://localhost:5173 and log in with the seeded Admin. A new password is required at first login; `SEED_ADMIN_PASSWORD` can then be cleared.

## Update

After new code arrives:

```bash
cd ~/charak-app/backend && npm install && npm run db:generate && npm run db:deploy
cd ~/charak-app/frontend && npm install
```

## Before going live

- Back up the database **and** the `UPLOAD_DIR` folder together every day, to somewhere outside the server.
- Use HTTPS: phones allow location only on secure addresses (and on localhost).
- Set `NODE_ENV=production`, the real `APP_ORIGIN`, and `TRUST_PROXY=1` behind a reverse proxy.

## Test

Tests **empty** their database and refuse to run unless its name ends in `_test`.

```bash
sudo -u postgres createdb -O charak charak_test
cd ~/charak-app/backend
cp .env.test.example .env.test   # set the password
DATABASE_URL="postgresql://charak:choose-a-password@localhost:5432/charak_test" npm run db:deploy
npm test
```

## Documentation index

| Document | Purpose |
|---|---|
| [PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) | What is being built, for whom, with which technology and constraints |
| [REQUIREMENTS.md](docs/REQUIREMENTS.md) | Requirement register and **Pending Client Questions** |
| [ACTORS_AND_PERMISSIONS.md](docs/ACTORS_AND_PERMISSIONS.md) | Actors, known access rules and permission matrix |
| [WORKFLOWS.md](docs/WORKFLOWS.md) | Business processes and their states |
| [DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | Built tables and data planning |
| [UI_STRUCTURE.md](docs/UI_STRUCTURE.md) | Navigation, screens and responsive behaviour |
| [API_CONTRACT.md](docs/API_CONTRACT.md) | Built endpoints and API planning |
| [SCOPE_AND_EXCLUSIONS.md](docs/SCOPE_AND_EXCLUSIONS.md) | MVP, future scope and exclusions |
| [DECISIONS.md](docs/DECISIONS.md) | Decisions, working assumptions and conflicts |

## How the documents are maintained

- Each requirement and question has one permanent ID, kept in [REQUIREMENTS.md](docs/REQUIREMENTS.md). Other documents link to the ID.
- Anything unknown is marked `PENDING CLIENT CONFIRMATION`. Business rules are never invented.
- When a feature is provided, all affected documents are updated together.
