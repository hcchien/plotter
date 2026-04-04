# ── Stage 1: base ────────────────────────────────────────────────────────────
FROM node:20-alpine AS base
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /repo

# ── Stage 2: install dependencies ────────────────────────────────────────────
FROM base AS deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/shared/package.json  ./packages/shared/
COPY packages/collab/package.json  ./packages/collab/
RUN pnpm install --frozen-lockfile

# ── Stage 3: build ────────────────────────────────────────────────────────────
FROM deps AS builder
COPY packages/shared ./packages/shared
RUN pnpm --filter @plotter/shared build

COPY packages/collab ./packages/collab
RUN pnpm --filter @plotter/collab build

# ── Stage 4: production image ─────────────────────────────────────────────────
FROM node:20-alpine AS runner
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /repo

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/shared/package.json  ./packages/shared/
COPY packages/collab/package.json  ./packages/collab/
RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /repo/packages/shared/dist  ./packages/shared/dist
COPY --from=builder /repo/packages/collab/dist  ./packages/collab/dist

WORKDIR /repo/packages/collab

ENV NODE_ENV=production
EXPOSE 1234
CMD ["node", "dist/index.js"]
