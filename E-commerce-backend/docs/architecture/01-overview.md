# 01 · Overview

A multi-tenant e-commerce REST backend. A single deployment serves many
independent stores ("tenants"), each isolated by a `projectId`. Clients
authenticate per-tenant, browse products, place orders (with atomic stock
control), and the system processes a mock payment asynchronously via a
transactional outbox.

## Tech stack

| Concern | Choice |
| --- | --- |
| Runtime / framework | Node.js + [NestJS 10](https://nestjs.com) |
| Language | TypeScript (path alias `@/*` → `src/*`) |
| ORM | [TypeORM 0.3](https://typeorm.io) |
| Database | PostgreSQL 16 |
| Object storage | MinIO (S3-compatible) for media/uploads |
| AuthN | `@nestjs/passport` + `passport-jwt` + `@nestjs/jwt`, `bcrypt` for password hashing, Node `crypto` for token hashing |
| Validation | `class-validator` + `class-transformer` via a global `ValidationPipe` |
| Rate limiting | `@nestjs/throttler` |
| API docs | `@nestjs/swagger` (Swagger UI at `/swagger`) |
| Dev/runtime | Docker Compose with hot reload (`start:dev`) |

## Feature modules

Each feature module follows the NestJS convention
`*.module.ts` / `*.controller.ts` / `*.service.ts` with `dto/` and `entities/`
subfolders.

| Module | Responsibility |
| --- | --- |
| `projects` | Tenants. Each `Project` has a `publicKey` + `privateKey`. Seeds a default project on startup. |
| `auth` | Register / login / refresh / logout. Owns the `Session` store and JWT strategy. |
| `users` | User records, roles (`user` / `admin`), default-admin seeding. |
| `products` | Product catalog, full-text search, sorting, stock, categories, media gallery. |
| `categories` | Product categories (many-to-many with products). |
| `orders` | Order creation (transactional, stock-locking), listing, status updates. |
| `payments` | **Mock** payment transactions + a transactional-outbox worker. |
| `media` | File uploads to MinIO; product gallery images and user avatars. |

## Cross-cutting code

| Folder | Contents |
| --- | --- |
| `common/guards` | `ProjectGuard`, `JwtAuthGuard`, `RolesGuard`, `UserThrottlerGuard` |
| `common/decorators` | `@Public()`, `@Roles()`, `@CurrentUser()`, `@CurrentProject()` |
| `common/interceptors` | `ResponseInterceptor` (envelope), `LoggingInterceptor` (masked request logs) |
| `common/entities` | `BaseEntity` (uuid id + timestamps + soft-delete) |
| `common/dto` + `common/utils` | `PaginationDto`, `createPaginatedDto`, `getSkip`/`buildPage` |
| `config` | `configuration()` env loader and the standalone `typeorm.config.ts` DataSource for migrations |

## Module map

```mermaid
flowchart TD
    subgraph Global["Global (APP_GUARD / global pipes & interceptors)"]
        TG[UserThrottlerGuard]
        PG[ProjectGuard]
        VP[ValidationPipe]
        RI[ResponseInterceptor]
        LI[LoggingInterceptor]
    end

    Auth[auth] --> Projects[projects]
    Auth --> Users[users]
    Orders[orders] --> Products[products]
    Orders --> Payments[payments]
    Products --> Categories[categories]
    Products --> Media[media]
    Users --> Media
    Payments -. outbox worker .-> Orders
    Payments -. outbox worker .-> Products

    PG --> Projects
```

Next: [Multi-Tenancy →](./02-multi-tenancy.md)
