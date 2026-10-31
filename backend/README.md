# Charak Ayurveda — Backend (Supabase)

There is **no Express/Node server** to run or host. The backend is a Supabase project, and this folder holds everything that defines it as code:

```
backend/
└── supabase/
    ├── config.toml      Supabase CLI config (local dev settings, auth options)
    ├── migrations/      SQL: tables, enums, RLS policies, RPC functions, views, seed
    └── functions/       Edge Functions (Deno/TypeScript) that need secret keys:
                         admin-create-user, admin-update-user, cloudinary-sign, cloudinary-delete
```

The frontend (`../frontend`) talks to it with `@supabase/supabase-js`, using the public anon key. Row Level Security and the SQL functions enforce who can do what.

See [`../CHARAK_APP_PLAN.md`](../CHARAK_APP_PLAN.md), Section 6, for the schema, RLS rules and functions.

## Common commands (run inside `backend/`, Node 24 via nvm)
```bash
npx supabase login                              # once
npx supabase link --project-ref <project-ref>   # once, connects to the cloud project
npx supabase migration new <name>               # create a new SQL migration file
npx supabase db push                            # apply migrations to the cloud project
npx supabase gen types typescript --linked > ../frontend/src/types/database.types.ts
npx supabase functions deploy <name>            # deploy an Edge Function
npx supabase secrets set CLOUDINARY_API_KEY=... CLOUDINARY_API_SECRET=...
```

Optional local Supabase (needs Docker, already installed in WSL): `npx supabase start`, then `npx supabase db reset` to re-run all migrations on a clean local DB.

## Rules
- Every schema change is a **new migration file**. Never edit a migration that is already applied to the cloud project.
- Turn **RLS on** for every new table.
- Secrets go in `supabase secrets set`, never in git.
