# ── Stage 1: base ────────────────────────────────────────────────────────────
FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /repo

# ── Stage 2: install dependencies (separate layer for cache) ─────────────────
FROM base AS deps
# Copy manifests only — layer is invalidated only when deps change
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/api/package.json    ./packages/api/
RUN pnpm install --frozen-lockfile

# ── Stage 3: build ────────────────────────────────────────────────────────────
FROM deps AS builder
COPY packages/shared ./packages/shared
RUN pnpm --filter @plotter/shared build

COPY packages/api ./packages/api
RUN pnpm --filter @plotter/api build

# ── Stage 4: production image ─────────────────────────────────────────────────
FROM node:20-alpine AS runner
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /repo

# Install production dependencies only
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/api/package.json    ./packages/api/
RUN pnpm install --frozen-lockfile --prod

# Copy compiled output
COPY --from=builder /repo/packages/shared/dist ./packages/shared/dist
COPY --from=builder /repo/packages/api/dist    ./packages/api/dist

# Uploads directory (bind-mounted or replaced by object storage in prod)
RUN mkdir -p ./packages/api/uploads

WORKDIR /repo/packages/api

ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "dist/index.js"]
