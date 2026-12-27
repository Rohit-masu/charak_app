# API image. Built from the backend folder: docker compose does this for you.
# Debian (slim), not Alpine: the TypeScript 7 compiler ships a glibc binary only.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# prisma generate needs a database address only as text; nothing connects during the build.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
# Dev tools stay in the image for now: migrations and the seed run with prisma and tsx at start-up.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src ./src
COPY package.json prisma.config.ts tsconfig.json docker-entrypoint.sh ./
COPY prisma ./prisma
RUN chmod +x docker-entrypoint.sh && mkdir -p /data/uploads && chown -R node:node /data
USER node
EXPOSE 4000
ENTRYPOINT ["./docker-entrypoint.sh"]
