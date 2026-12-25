# E-Commerce Backend Documentation

Developer documentation for the multi-tenant e-commerce REST backend
(NestJS 10 · TypeORM 0.3 · PostgreSQL 16 · MinIO).

The docs are split into two sections.

## 1. [Architecture](./architecture/)

How the system is wired together — the authentication scheme, multi-tenancy,
the request pipeline, and the techniques/libraries behind it all.

| Page | What it covers |
| --- | --- |
| [01 · Overview](./architecture/01-overview.md) | System map, module list, and tech stack |
| [02 · Multi-Tenancy](./architecture/02-multi-tenancy.md) | `Project` = tenant, `X-Public-Key`, `ProjectGuard`, `projectId` scoping |
| [03 · Authentication](./architecture/03-authentication.md) | The opaque-token-over-JWT scheme, `Session` table, register/login/refresh/logout |
| [04 · Request & Data Flow](./architecture/04-request-data-flow.md) | The full guard → strategy → controller → interceptor pipeline |
| [05 · Techniques & Libraries](./architecture/05-techniques-and-libraries.md) | Soft-delete, pessimistic locking, outbox pattern, full-text search, rate limiting |

## 2. [Application Guide](./application/)

How the application is intended to work — domain logic, the data model,
pagination, DTO conventions, and the response envelope.

| Page | What it covers |
| --- | --- |
| [01 · Domain Logic](./application/01-domain-logic.md) | How each feature module behaves; order creation & product search deep-dives |
| [02 · Database Schema](./application/02-database-schema.md) | ER diagram, per-entity column tables, migrations timeline |
| [03 · Pagination](./application/03-pagination.md) | `PaginationDto`, `getSkip`/`buildPage`, the `Paginated<T>` shape |
| [04 · DTOs & Validation](./application/04-dtos-and-validation.md) | Global `ValidationPipe`, `class-validator` patterns, representative DTOs |
| [05 · Response Envelope](./application/05-response-envelope.md) | The `{ success, data }` wrapper and error shape |

## Quick reference

- **Run:** `npm install` → `cp .env.example .env` → `npm run start:dev` (API on `:3000`)
- **API docs (Swagger UI):** `http://localhost:3000/swagger`
- **Setup & build instructions:** [`../README.md`](../README.md)
- **Agent/contributor instructions:** [`../CLAUDE.md`](../CLAUDE.md)

> **Note:** The `payments` module is a **mock** used to demonstrate architectural
> patterns (transactional outbox, idempotent workers). It does not integrate a real
> payment processor.
