# Build from the repository root so the image includes packages/shared
# and the workspace package-lock.json. Two images come out of this file:
#   docker build -f apps/api/Dockerfile .                   # API (runtime)
#   docker build -f apps/api/Dockerfile --target migrate .  # migrations

# --- build: compile shared, generate the Prisma client, build the API ---
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
# Scripts are skipped: the root postinstall needs sources not copied yet.
# The linter goes: neither the build nor the migrate image (made from this
# stage) runs it, and its Go binary brings CVEs of its own.
RUN npm ci --ignore-scripts \
 && rm -rf node_modules/oxlint node_modules/oxlint-tsgolint \
  node_modules/@oxlint node_modules/@oxlint-tsgolint

COPY packages/shared packages/shared
COPY apps/api apps/api
RUN npm run build -w @kanbase/shared \
 && npm run build -w @kanbase/api

# --- migrate: Prisma CLI and migrations; runs once, then exits ---
# Reuses the build stage, which already has every dependency, the schema,
# the migrations and prisma.config.ts.
FROM build AS migrate
# Alpine's security fixes, which the base image can be slow to pick up.
RUN apk upgrade --no-cache
# Downloads the migration engine (skipped by --ignore-scripts above); the
# image runs as a non-root user that cannot write to node_modules. The
# OpenSSL 3 libraries it links against are already in node:22-alpine.
RUN npm rebuild @prisma/engines prisma \
 # npm is not needed past this point (see the runtime stage).
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
  /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
WORKDIR /app/apps/api
USER node
CMD ["node", "../../node_modules/prisma/build/index.js", "migrate", "deploy"]

# --- prod-deps: production node_modules, without the Prisma CLI ---
FROM node:22-alpine AS prod-deps
WORKDIR /app
# npm 11: the npm 10 bundled with Node 22 keeps the CLI on uninstall.
RUN npm install -g npm@11.20.0

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev --ignore-scripts -w @kanbase/api -w @kanbase/shared \
 # @prisma/client declares the CLI (prisma) as an optional peer dependency,
 # so npm keeps it even with --omit=dev. The API only needs the client.
 && npm uninstall prisma dotenv -w @kanbase/api --omit=dev --ignore-scripts \
 && test ! -e node_modules/prisma

# --- runtime: the API only; no Prisma CLI, no migrations ---
# Last stage, so it is the image built without --target.
FROM node:22-alpine AS runtime
# Alpine's security fixes (see the migrate stage).
RUN apk upgrade --no-cache
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY --from=prod-deps /app/node_modules node_modules

COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist

# The API runs with node alone: drop the package managers of the base image,
# whose own dependencies are a frequent source of CVEs.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
  /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
  /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app/apps/api
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
