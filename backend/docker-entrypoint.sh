#!/bin/sh
# Brings the database up to date, adds the default roles and first Admin if missing, then starts the API.
set -e
npx prisma migrate deploy
npx tsx prisma/seed.ts
if [ "$DEMO_DATA" = "1" ]; then
  npx tsx prisma/demo.ts
fi
exec node dist/server.js
