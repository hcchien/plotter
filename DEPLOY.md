# Production Deployment — Google Cloud Run

This guide deploys Plotter to three Cloud Run services backed by Cloud SQL
(PostgreSQL), Memorystore (Redis), and Artifact Registry.

```
Cloud Run: plotter-web   ──► Cloud Run: plotter-api  ──► Cloud SQL (PostgreSQL)
                                                      ──► Memorystore (Redis)
Cloud Run: plotter-collab ──────────────────────────► Cloud SQL (PostgreSQL)
```

Automated deployments are handled by **Cloud Build** (`cloudbuild.yaml` at the
repo root). Every push to `main` builds fresh images and rolls them out.

---

## Prerequisites

- Google Cloud project with billing enabled
- `gcloud` CLI authenticated (`gcloud auth login`)
- The following APIs enabled:

```bash
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  redis.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com
```

---

## 1. Create infrastructure

### Artifact Registry repository

```bash
gcloud artifacts repositories create plotter \
  --repository-format=docker \
  --location=us-central1 \
  --description="Plotter container images"
```

### Cloud SQL (PostgreSQL 16)

```bash
gcloud sql instances create plotter-db \
  --database-version=POSTGRES_16 \
  --tier=db-g1-small \
  --region=us-central1 \
  --storage-auto-increase

gcloud sql databases create plotter --instance=plotter-db

gcloud sql users create plotter \
  --instance=plotter-db \
  --password=<STRONG_PASSWORD>
```

Retrieve the instance connection name:

```bash
gcloud sql instances describe plotter-db --format="value(connectionName)"
# → your-project:us-central1:plotter-db
```

### Memorystore (Redis 7)

```bash
gcloud redis instances create plotter-redis \
  --size=1 \
  --region=us-central1 \
  --redis-version=redis_7_0 \
  --tier=basic
```

Get the Redis host:

```bash
gcloud redis instances describe plotter-redis \
  --region=us-central1 \
  --format="value(host)"
```

> Cloud Run services connect to Memorystore via Serverless VPC Access. See
> [GCP docs](https://cloud.google.com/memorystore/docs/redis/connect-redis-instance-cloud-run)
> for VPC connector setup.

---

## 2. Store secrets in Secret Manager

Plotter reads sensitive config from Secret Manager at deploy time. Create one
secret per variable:

```bash
# Database URL — use the Cloud SQL socket path for Cloud Run
echo -n "postgresql://plotter:<PASSWORD>@/plotter?host=/cloudsql/your-project:us-central1:plotter-db" \
  | gcloud secrets create plotter-db-url --data-file=-

# Redis URL — internal VPC IP (no password for Memorystore basic tier)
echo -n "redis://<REDIS_HOST>:6379" \
  | gcloud secrets create plotter-redis-url --data-file=-

# JWT secrets — generate with: openssl rand -hex 32
echo -n "<ACCESS_SECRET>" \
  | gcloud secrets create plotter-jwt-access --data-file=-

echo -n "<REFRESH_SECRET>" \
  | gcloud secrets create plotter-jwt-refresh --data-file=-

# Public URL of the deployed web service (set after first deploy, see step 5)
echo -n "https://plotter-web-<HASH>-uc.a.run.app" \
  | gcloud secrets create plotter-frontend-url --data-file=-
```

Grant the Cloud Build service account access to the secrets:

```bash
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format="value(projectNumber)")
CB_SA="${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com"

gcloud secrets add-iam-policy-binding plotter-db-url \
  --member="serviceAccount:${CB_SA}" --role="roles/secretmanager.secretAccessor"

# Repeat for each secret:
for secret in plotter-redis-url plotter-jwt-access plotter-jwt-refresh plotter-frontend-url; do
  gcloud secrets add-iam-policy-binding $secret \
    --member="serviceAccount:${CB_SA}" --role="roles/secretmanager.secretAccessor"
done
```

Also grant the **Cloud Run runtime service account** secret access so the
services can read them at startup:

```bash
CR_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

for secret in plotter-db-url plotter-redis-url plotter-jwt-access plotter-jwt-refresh plotter-frontend-url; do
  gcloud secrets add-iam-policy-binding $secret \
    --member="serviceAccount:${CR_SA}" --role="roles/secretmanager.secretAccessor"
done
```

---

## 3. Grant Cloud Build permissions

```bash
CB_SA="${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${CB_SA}" \
  --role="roles/run.admin"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${CB_SA}" \
  --role="roles/iam.serviceAccountUser"

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${CB_SA}" \
  --role="roles/artifactregistry.writer"
```

---

## 4. Connect Cloud Build to the repository

In the Cloud Console → **Cloud Build → Triggers**, connect your GitHub (or
Cloud Source Repositories) repo and create a trigger:

| Field | Value |
|-------|-------|
| Event | Push to branch |
| Branch | `^main$` |
| Config | `cloudbuild.yaml` |
| Substitution `_REGION` | `us-central1` |
| Substitution `_AR_REPO` | `plotter` |
| Substitution `_API_URL` | *(leave blank for first run; update after step 5)* |
| Substitution `_COLLAB_URL` | *(leave blank for first run; update after step 5)* |

---

## 5. First deploy

Push to `main` (or trigger manually) to kick off the first build:

```bash
gcloud builds submit --config=cloudbuild.yaml \
  --substitutions=_REGION=us-central1,_AR_REPO=plotter,_API_URL=https://placeholder,_COLLAB_URL=wss://placeholder
```

After the build completes, retrieve the assigned service URLs:

```bash
gcloud run services describe plotter-api \
  --region=us-central1 --format="value(status.url)"

gcloud run services describe plotter-collab \
  --region=us-central1 --format="value(status.url)"

gcloud run services describe plotter-web \
  --region=us-central1 --format="value(status.url)"
```

Update the secrets and trigger substitutions with the real URLs:

```bash
# Update frontend URL secret
echo -n "https://plotter-web-<HASH>-uc.a.run.app" \
  | gcloud secrets versions add plotter-frontend-url --data-file=-
```

Update the Cloud Build trigger substitutions `_API_URL` and `_COLLAB_URL` to the
real Cloud Run URLs, then re-run the trigger. The web image will be rebuilt with
the correct public URLs baked in.

---

## 6. Run database migrations

Migrations run automatically as part of the Cloud Build pipeline (step 5 in
`cloudbuild.yaml`). To run them manually:

```bash
# Connect to the Cloud SQL instance via proxy
cloud-sql-proxy your-project:us-central1:plotter-db &

DATABASE_URL="postgresql://plotter:<PASSWORD>@localhost:5432/plotter" \
  pnpm db:migrate
```

---

## 7. Custom domain (optional)

Map a custom domain to each Cloud Run service:

```bash
gcloud beta run domain-mappings create \
  --service=plotter-web \
  --domain=app.example.com \
  --region=us-central1
```

Follow the DNS instructions printed by the command. Repeat for the API
(`api.example.com`) and collab (`ws.example.com`) services, then update
`_API_URL` / `_COLLAB_URL` accordingly.

---

## 8. File uploads in production

By default, uploaded files are written to the container filesystem, which is
ephemeral on Cloud Run. For durable storage, mount a Cloud Storage bucket using
the [GCS FUSE volume mount](https://cloud.google.com/run/docs/configuring/services/cloud-storage-volume-mounts)
or replace the upload handler with direct-to-GCS signed URLs.

Quick workaround using a Cloud Storage FUSE mount:

```bash
gcloud storage buckets create gs://plotter-uploads-$PROJECT_ID \
  --location=us-central1

gcloud run services update plotter-api \
  --region=us-central1 \
  --add-volume=name=uploads,type=cloud-storage,bucket=plotter-uploads-$PROJECT_ID \
  --add-volume-mount=volume=uploads,mount-path=/repo/packages/api/uploads
```

---

## Environment variable reference

### plotter-api (Cloud Run service)

| Variable | Source | Description |
|----------|--------|-------------|
| `NODE_ENV` | env var | `production` |
| `PORT` | env var | `3001` |
| `HOST` | env var | `0.0.0.0` |
| `DATABASE_URL` | Secret Manager | PostgreSQL connection string |
| `REDIS_URL` | Secret Manager | Redis connection string |
| `JWT_ACCESS_SECRET` | Secret Manager | ≥32 char random string |
| `JWT_REFRESH_SECRET` | Secret Manager | ≥32 char random string |
| `JWT_ACCESS_EXPIRES_IN` | env var (optional) | Default `15m` |
| `JWT_REFRESH_EXPIRES_IN` | env var (optional) | Default `7d` |
| `FRONTEND_URL` | Secret Manager | Public URL of the web service |

### plotter-collab (Cloud Run service)

| Variable | Source | Description |
|----------|--------|-------------|
| `NODE_ENV` | env var | `production` |
| `PORT` | env var | `1234` |
| `DATABASE_URL` | Secret Manager | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Secret Manager | Must match the API value |
| `FRONTEND_URL` | Secret Manager | Public URL of the web service (CORS) |

### plotter-web (Cloud Run service)

| Variable | Baked at build | Description |
|----------|---------------|-------------|
| `NEXT_PUBLIC_API_URL` | `--build-arg` | HTTPS URL of plotter-api |
| `NEXT_PUBLIC_COLLAB_URL` | `--build-arg` | WSS URL of plotter-collab |

> `NEXT_PUBLIC_*` variables are embedded into the JavaScript bundle at `next build`
> time. Changing them requires a new image build and deploy.

---

## Monitoring & logs

```bash
# Tail logs for any service
gcloud run services logs tail plotter-api --region=us-central1
gcloud run services logs tail plotter-collab --region=us-central1
gcloud run services logs tail plotter-web --region=us-central1

# View recent builds
gcloud builds list --limit=5
```

The API exposes a health check endpoint at `GET /health` which Cloud Run uses
for readiness probes.
