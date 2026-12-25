# E-Commerce

A full-stack **multi-tenant e-commerce** application:

- **Backend** — a NestJS + PostgreSQL REST API (one deployment serves many
  isolated stores). Token-based auth, product catalog with full-text search and
  categories, stock-safe order placement, an asynchronous (mock) payment
  pipeline, and file uploads.
- **Frontend** — an Angular 17 web app that consumes the API.

Everything runs together with Docker Compose.

## Repository layout

```
E-commerce/
├── E-commerce-backend/    # NestJS REST API
├── E-commerce-frontend/   # Angular web app
└── docker-compose.yml     # runs backend + frontend + Postgres + S3 storage
```

## Run everything (Docker — recommended)

**Requirement:** Docker + Docker Compose.

```bash
# 1. Create the backend environment file (edit values if you like)
cp E-commerce-backend/.env.example E-commerce-backend/.env

# 2. Build and start the whole stack from the repo root
docker compose up --build
```

Compose starts four services: the backend API, the frontend, a PostgreSQL
database, and an S3-compatible storage service. On first boot the database
schema is created automatically and a default store (project) + admin user are
seeded from the `DEFAULT_*` values in `E-commerce-backend/.env`.

### How to reach it

| Service | URL | Notes |
| --- | --- | --- |
| **Frontend (web app)** | `http://localhost:8080` | Override the port with `FRONTEND_PORT`. |
| **Backend API** | `http://localhost:3000` | Override with `PORT`. |
| **Swagger (API docs)** | `http://localhost:3000/swagger` | Interactive API documentation. |
| **PostgreSQL** | `localhost:5433` | Exposed for inspection/tooling. |
| **S3 storage** | `localhost:9100` | S3-compatible object storage. |

## Seed the database

Seeding happens in two layers:

**1. Automatic (on startup).** The first time the backend boots it creates the
database schema and seeds a default store (project) + admin user from the
`DEFAULT_*` values in `E-commerce-backend/.env`. You don't run anything for this.

**2. Sample data (optional).** A script loads example users, categories, and
products (with images) from
[`E-commerce-backend/src/database/seed-data.json`](./E-commerce-backend/src/database/seed-data.json).
Run it **after** the backend has started at least once (so the schema and the
default project already exist):

```bash
# Docker: run inside the running backend container
docker compose exec app npm run seed

# Local (no Docker): from the backend folder, against your local Postgres
cd E-commerce-backend
npm run seed
```

The script is idempotent — it clears its previously seeded data and re-inserts a
clean set each run (the project and the default admin are preserved). Re-running
it is safe.

## Run locally without Docker (dev)

You'll need **Node.js 22+**, plus a running **PostgreSQL** and an **S3/MinIO**
service the backend can reach.

```bash
# Backend  →  http://localhost:3000
cd E-commerce-backend
npm install
cp .env.example .env        # point DB_* / MINIO_* at your local services
npm run start:dev

# Frontend  →  http://localhost:4200
cd E-commerce-frontend
npm install
npm start                   # ng serve
```

## Using Swagger

1. Open **`http://localhost:3000/swagger`**.
2. Call **`POST /auth/register`** (or `POST /auth/login`) via **Try it out** and
   copy the `accessToken` from the response.
   - Requests also need the tenant header `X-Public-Key` — the seeded value is
     `DEFAULT_PROJECT_PUBLIC_KEY` from `E-commerce-backend/.env`.
3. Click **Authorize** (top right), paste the `accessToken` (Bearer) and your
   `X-Public-Key`, then **Authorize**.
4. Call any endpoint directly from the page.

> Prefer Postman? Import
> [`E-commerce-backend/ecommerce.postman_collection.json`](./E-commerce-backend/ecommerce.postman_collection.json)
> — it auto-saves your tokens after login/register.

## Documentation

In-depth backend docs live in
[`E-commerce-backend/docs/`](./E-commerce-backend/docs/):

- **[Architecture](./E-commerce-backend/docs/architecture/)** — auth,
  multi-tenancy, request flow, and the patterns used.
- **[Application Guide](./E-commerce-backend/docs/application/)** — domain logic,
  database schema, pagination, and DTOs.
