# Free hosting for the client trial

Goal: the client uses the real app from their phone, and sees admin-panel changes on a **copy** of the website. The live site (ayurvedacharak.com) is not touched.

| Part | Where | Address |
| --- | --- | --- |
| Live website (no change) | Vercel, the existing project | ayurvedacharak.com |
| App screens (new) | Vercel, a **new** project from the `charak_app` repo, folder `frontend` | https://charak-app.vercel.app |
| API (new) | Render free web service, Docker, folder `backend` | https://charak-ayurveda-api.onrender.com |
| Database (new) | Neon free Postgres | (secret connection string) |
| Website copy for the trial | The same website project on Vercel, branch `demo` (a preview) | https://…-git-demo-….vercel.app |

The app screens call `/api/...` on their own address; Vercel passes those calls to Render (`frontend/vercel.json`). So login cookies work, and Render is never opened directly.

Photos and website images are kept in the database, because Render's free plan has no lasting disk.

## Limits of the free plans

- Render sleeps after 15 minutes without use. The first open after that takes about a minute; if the app shows an error, wait and tap *Try again*. Step 5 keeps it awake during the working day.
- Neon free: 0.5 GB of data, enough for a trial.
- This is for trying the app. Before real use: a paid server (about ₹400–600 a month), backups, and a fresh database.

## Step 1. Neon (database)

1. Open neon.tech → **Sign up** → *Continue with GitHub*.
2. Create a project: name `charak`, Postgres version 17, region **AWS Asia Pacific (Singapore)**.
3. On the project dashboard → **Connect**. Turn **Connection pooling off**, and copy the connection string (it starts with `postgresql://` and ends with `sslmode=require`).
4. Keep it secret. **Do not send it on chat.** You paste it into Render in step 3.

## Step 2. Vercel (app screens)

Do this before Render, so the app address is known.

1. Open vercel.com (the same account as the website) → **Add New… → Project**.
2. Import the GitHub repo **charak_app**. If it is not in the list, choose *Adjust GitHub App permissions* and allow it.
3. Project name: `charak-app`. **Root Directory: `frontend`**. Framework: Vite (it is picked by itself). Leave the rest as it is.
4. **Deploy.** It opens at `https://charak-app.vercel.app`. The login page shows, but login fails until Render is ready.
5. If Vercel gave another address (the name was taken), send it to me: it goes into `APP_ORIGIN`.

## Step 3. Render (API)

1. Open render.com → **Get started** → *GitHub*. Allow access to the repo **charak_app**.
2. **New → Web Service** → choose `charak_app`.
3. Fill in:
   - Name: `charak-ayurveda-api` (this gives `charak-ayurveda-api.onrender.com`; `charak-api` is taken; if Render gives another address, send it to me, because `frontend/vercel.json` points to it)
   - Language: **Docker**
   - Branch: `main`
   - Region: **Singapore**
   - Root Directory: `backend`
   - Dockerfile Path: `./Dockerfile`
   - Instance type: **Free**
4. **Environment Variables** (Add from .env is fine too):

   | Key | Value |
   | --- | --- |
   | `DATABASE_URL` | the Neon connection string from step 1 |
   | `APP_ORIGIN` | `https://charak-app.vercel.app` (the address from step 2) |
   | `NODE_ENV` | `production` |
   | `TRUST_PROXY` | `2` |
   | `SEED_ADMIN_USERNAME` | `admin` |
   | `SEED_ADMIN_PASSWORD` | a strong password, at least 10 characters |
   | `DEMO_DATA` | `1` (adds sample doctors, orders and the users ravi, amit, sunita) |
   | `DEMO_PASSWORD` | another strong password; it becomes the password of admin, ravi, amit and sunita |

5. Advanced → **Health Check Path**: `/api/health`.
6. **Create Web Service.** The first build takes 5–10 minutes. In **Logs** you should see the migrations, then `Demo data added`, then the server starting.
7. Open `https://charak-app.vercel.app` and log in as `admin` with `DEMO_PASSWORD`.

## Step 4. Website copy for the trial (live site stays the same)

1. Vercel → the **website** project → Settings → **Environment Variables**. Add these two, ticking **Preview only** (untick Production):
   - `VITE_CMS_URL` = `https://charak-app.vercel.app`
   - `VITE_STAFF_URL` = `https://charak-app.vercel.app`
2. Tell me; I push a branch `demo` to the website repo. Vercel builds it as a preview and shows its address under Deployments (like `charak-ayurveda-git-demo-….vercel.app`).
3. Changes in the app's **Website** section show on that preview address after a reload. ayurvedacharak.com keeps the built-in content until we connect it at go-live.

## Step 5. Keep it awake in working hours (optional)

1. Open cron-job.org → free account → **Create cronjob**.
2. URL: `https://charak-ayurveda-api.onrender.com/api/health`, every **10 minutes**, only **8:00 to 21:00** India time.
3. Not all night: Neon's free plan counts the hours the database is awake.

## What to send me

- The Vercel app address and the Render address, if they differ from the ones above.
- A screenshot of the Render log if the deploy fails.
- **Never** passwords or the Neon connection string.

Every push to `main` of `charak_app` updates the trial by itself (Vercel and Render both rebuild).

## What to send the client

1. The app link `https://charak-app.vercel.app`, with the logins (admin, ravi as MR, sunita as Team Leader) and the password, in a separate message.
2. The guide `Charak-app-guide.pdf`.
3. The website preview link.
4. Ask for feedback on WhatsApp with a screenshot of the screen it is about.
