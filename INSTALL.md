# Local Development Setup

## Prerequisites

| Tool | Minimum version | Install |
|------|----------------|---------|
| Node.js | 20.x | [nodejs.org](https://nodejs.org) or `nvm install 20` |
| pnpm | 9.x | `npm install -g pnpm` |
| Docker Desktop | latest | [docker.com](https://www.docker.com/products/docker-desktop/) |

## 1. Clone the repository

```bash
git clone https://github.com/your-org/plotter.git
cd plotter
```

## 2. Start infrastructure services

The `docker-compose.yml` at the repo root starts PostgreSQL, Redis, and MinIO
(object storage, optional for local development).

```bash
docker compose up -d
```

Verify everything is running:

```bash
docker compose ps
```

Expected services and ports:

| Service | Port | Credentials |
|---------|------|-------------|
| PostgreSQL 16 | 5432 | `plotter` / `plotter_secret` / db `plotter_dev` |
| Redis 7 | 6379 | password `redis_secret` |
| MinIO | 9000 (API) / 9001 (console) | `plotter_minio` / `minio_secret123` |

## 3. Install dependencies

```bash
pnpm install
```

This installs all workspace packages in a single pass.

## 4. Configure environment variables

Copy the example files and edit as needed:

```bash
cp packages/api/.env.example    packages/api/.env
cp packages/collab/.env.example packages/collab/.env
cp packages/web/.env.local.example packages/web/.env.local
```

### packages/api/.env

```dotenv
NODE_ENV=development
PORT=3001
HOST=0.0.0.0

DATABASE_URL=postgresql://plotter:plotter_secret@localhost:5432/plotter_dev
REDIS_URL=redis://:redis_secret@localhost:6379

# Generate with: openssl rand -hex 32
JWT_ACCESS_SECRET=change_me_access_secret_at_least_32_chars_long
JWT_REFRESH_SECRET=change_me_refresh_secret_at_least_32_chars_long

JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

FRONTEND_URL=http://localhost:3000
```

### packages/collab/.env

```dotenv
PORT=1234

DATABASE_URL=postgresql://plotter:plotter_secret@localhost:5432/plotter_dev

# Must match JWT_ACCESS_SECRET in the API
JWT_ACCESS_SECRET=change_me_access_secret_at_least_32_chars_long

FRONTEND_URL=http://localhost:3000
```

### packages/web/.env.local

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_COLLAB_URL=ws://localhost:1234
```

> **Note:** `NEXT_PUBLIC_*` variables are baked into the browser bundle at build
> time by Next.js. The API and collab URLs must be reachable from the user's
> browser, not just the server.

## 5. Run database migrations

```bash
pnpm db:migrate
```

This runs Drizzle Kit migrations in `packages/api/src/db/migrations/` against
the PostgreSQL instance configured in `packages/api/.env`.

To open the Drizzle Studio GUI:

```bash
pnpm db:studio
```

## 6. Start the development servers

```bash
pnpm dev
```

This starts all three services in parallel:

| Service | URL | Description |
|---------|-----|-------------|
| Web | http://localhost:3000 | Next.js dev server with hot reload |
| API | http://localhost:3001 | Fastify with `tsx watch` |
| Collab | ws://localhost:1234 | Hocuspocus WebSocket |

To start services individually:

```bash
pnpm dev:api      # API only
pnpm dev:collab   # Collab server only
pnpm dev:web      # Web only
```

## 7. First-time use

1. Open [http://localhost:3000](http://localhost:3000).
2. Click **Sign up** and create an account.
3. Create a workspace and start adding pages.

## Useful commands

```bash
# Regenerate Drizzle types after schema changes
pnpm db:generate

# Re-run migrations
pnpm db:migrate

# Stop and remove Docker containers
docker compose down

# Stop containers and delete volumes (wipes database)
docker compose down -v

# Build all packages
pnpm build
```

## File uploads

In development, uploaded images are stored in `packages/api/uploads/` and served
at `http://localhost:3001/uploads/<filename>`. This directory is created
automatically on first upload. For production, use an object storage bucket
(see [DEPLOY.md](./DEPLOY.md)).

## Troubleshooting

**`pnpm install` fails with peer dependency errors**
Run `pnpm install --no-strict-peer-dependencies`. This monorepo pins TipTap
extensions to compatible versions; the warnings are safe to ignore.

**Port already in use**
Check for conflicting processes:
```bash
lsof -i :3000 -i :3001 -i :1234 -i :5432
```

**Migrations fail with "relation already exists"**
The migration history may be out of sync. Drop the schema and start fresh:
```bash
docker compose down -v && docker compose up -d && pnpm db:migrate
```

**WebSocket connection refused in the editor**
Ensure the collab server is running (`pnpm dev:collab`) and that
`NEXT_PUBLIC_COLLAB_URL` in `packages/web/.env.local` points to `ws://localhost:1234`.
