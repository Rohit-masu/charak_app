# Charak Ayurveda — Main App (Admin + MR)

A plain **React 19 + Vite + TypeScript** single-page app. **Not Next.js**, and no server rendering. The build output (`dist/`) is static files. The backend is Supabase.

Read the full plan first: [`../CHARAK_APP_PLAN.md`](../CHARAK_APP_PLAN.md). The backend (Supabase migrations and Edge Functions) lives in [`../backend`](../backend).

## Stack
React 19 · Vite 8 · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · React Router v7 (SPA/library mode) · TanStack Query · react-hook-form + zod · Supabase · Cloudinary · Leaflet/OSM · Recharts · ExcelJS

## Run locally (WSL, Node 24 via nvm)
```bash
cp .env.example .env   # fill in Supabase + Cloudinary values
npm install
npm run dev            # http://localhost:5173 (also on LAN for phone testing)
npm run build          # outputs dist/
```

## Conventions
- Import from `src` with the `@/` alias (e.g. `@/lib/supabase`).
- Never put secret keys (Supabase service role, Cloudinary API secret) in `VITE_*` variables. Anything prefixed `VITE_` ends up in the browser bundle.
