# Build from the repository root so the image includes packages/shared
# and the workspace package-lock.json:
#   docker build -f apps/api/Dockerfile .

# --- build: compile shared, generate the Prisma client, build the API ---
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
# Scripts are skipped: the root postinstall needs sources not copied yet.
RUN npm ci --ignore-scripts

COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @kanbase/shared \
 && npm run build -w @kanbase/api

# --- runtime: production dependencies and compiled code only ---
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
# openssl: required by the Prisma engines on Alpine.
RUN apk add --no-cache openssl
RUN npm ci --omit=dev --ignore-scripts -w @kanbase/api -w @kanbase/shared \
 # Downloads the migration engine used by `prisma migrate deploy`; the image
 # runs as a non-root user that cannot write to node_modules at runtime.
 && npm rebuild @prisma/engines prisma \
 && npm cache clean --force

COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
# Needed by `prisma migrate deploy` (Railway pre-deploy command).
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/

WORKDIR /app/apps/api
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
