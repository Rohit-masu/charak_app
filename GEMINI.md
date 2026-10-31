# Instructions for AI agents (Gemini / Claude / others)

You are continuing the build of the **Charak Ayurveda Admin + MR web app**. Everything you need is in this repo. Read this file fully before touching code.

## 1. Read in this order
1. **`CHARAK_APP_PLAN.md`**: the single source of truth for scope, stack, schema, flows and tasks. Section 9 is the task list. **Ticked boxes `[x]` are done; the first unticked box is your next task.**
2. `frontend/README.md` and `backend/README.md`: how each part runs.
3. `CLIENT_QUESTIONS.md`: open questions to the client. Until answers arrive, use the defaults written in the plan (Section 13) and **don't invent business rules**.

## 2. Hard rules (do not break)
- **Frontend is plain React 19 + Vite + TypeScript (SPA).** Never use Next.js, Remix, React Router framework mode, Astro or SSR. Never run `create-next-app`. For shadcn, always use `-t vite`.
- **Backend is Supabase** (Postgres + Auth + RLS + Edge Functions). Don't add an Express/Node server, PHP, MongoDB or SQL Server unless the plan's decision log (Section 12) says so.
- **₹0 running cost.** Only free tiers. Don't add a paid service, paid API or paid npm package. If something seems to need one, stop and write it as a question.
- **Scope = the proposal.** Don't build anything from plan Section 4.3 (out of scope: payment gateway, OTP, auto WhatsApp/SMS, live tracking, P&L, Sheets sync, native app).
- **Security:**
  - Never commit `.env` or any secret.
  - Never put the Supabase service-role key or the Cloudinary API secret in `VITE_*` variables or in frontend code.
  - Enable RLS on every table.
  - Business rules (prices, stock, totals, status changes) run in **Postgres RPC functions**, never only in the browser. Don't trust prices sent from the client.
- **Migrations:** every DB change is a **new** file in `backend/supabase/migrations/` (create it with `npx supabase migration new <name>`). Never edit an already-applied migration.
- **Mobile first:** MR screens must work on a small Android phone (360 px wide) with large tap targets.
- **Language:** UI text in simple English, kept in one place where practical so a Hindi version can be added later.

## 3. Environment
- The code lives in **WSL Ubuntu** at `/home/rohit/charak_app` (user `rohit`).
- Node **24 via nvm**. In non-interactive shells, load it first:
  ```bash
  export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"
  ```
- Frontend: `cd frontend && npm install && npm run dev | build | lint`
- Backend: `cd backend && npx supabase <command>`. Docker is installed, so `npx supabase start` runs a local Supabase for testing migrations.
- Secrets: copy `frontend/.env.example` to `frontend/.env` and ask the human for the values. Edge Function secrets go through `npx supabase secrets set`.

## 4. How to work
1. Pick the **next unticked task** in plan Section 9. Do one task (or a small group in the same phase) at a time.
2. Before calling a task done, make sure `npm run build` and `npm run lint` pass in `frontend/`. For SQL changes, make sure `npx supabase db reset` (local) applies all migrations cleanly.
3. **Tick the box** in `CHARAK_APP_PLAN.md`. If you made a decision the plan didn't cover, add a row to the **Decision log (Section 12)**.
4. Commit small and clear: `<area>: <what>` (e.g. `db: add orders and payments tables`, `frontend: login page`). Push to `main` on `git@github.com:Rohit-masu/charak_app.git` only when asked.
5. If a task is blocked on a client answer or on a missing account or key, **skip to the next task that isn't blocked**, and list the blocker in your summary.

## 5. Where things stand (update this list when you finish a phase)
- **Done:**
  - Plan and client questionnaire.
  - `frontend/` scaffolded (React 19, Vite 8, Tailwind v4, `@/` alias, router, react-query, supabase-js, forms, zod, date-fns). Build and lint pass.
  - `backend/supabase` initialised, with public signup disabled.
- **Next:**
  - Task **0.3b** (shadcn/ui with the Vite template).
  - **Phase 1** (migrations `0001`–`0005`: schema, RLS, functions, views, seed). These can be written and tested on local Supabase now.
- **Waiting on the human:**
  - Supabase cloud project (Mumbai region): URL + anon key.
  - Cloudinary account.
  - Brand colours and logo from the landing page.
  - Client answers to `CLIENT_QUESTIONS.md` (needed from Phase 3 onwards; use dummy data until then).
