# 02 · Database Schema

PostgreSQL 16 via TypeORM 0.3. Entities are defined in `src/**/*.entity.ts`.

## Conventions

- **`BaseEntity`** (`src/common/entities/base.entity.ts`) is the parent of most
  entities and adds:

  | Column | Type | Notes |
  | --- | --- | --- |
  | `id` | `uuid` | primary key (`PrimaryGeneratedColumn('uuid')`) |
  | `created_at` | `timestamp` | `@CreateDateColumn` |
  | `updated_at` | `timestamp` | `@UpdateDateColumn` |
  | `deleted_at` | `timestamp?` | `@DeleteDateColumn` — soft delete; `null` while active |

- **Soft delete:** rows are never physically removed; reads filter
  `deleted_at IS NULL`. Unique indexes are **partial** (`WHERE deleted_at IS NULL`).
- **Multi-tenancy:** every domain table has a `project_id` FK and tenant-scoped
  indexes.
- **Money** columns are `decimal(10,2)` and use a transformer so they surface in
  TypeScript as `number` (Postgres returns `decimal` as a string).

> **Exceptions to `BaseEntity`:** `OrderItem` has `id` + `created_at` +
> `updated_at` but **no `deleted_at`** (line items are not independently
> soft-deleted). `Session` declares its own id/timestamps and keeps a
> `deleted_at` for logout.

## ER diagram

```mermaid
erDiagram
    PROJECT ||--o{ USER : "has"
    PROJECT ||--o{ PRODUCT : "has"
    PROJECT ||--o{ ORDER : "has"
    PROJECT ||--o{ CATEGORY : "has"
    PROJECT ||--o{ MEDIA : "has"
    PROJECT ||--o{ SESSION : "has"
    PROJECT ||--o{ PAYMENT_TRANSACTION : "has"

    USER ||--o{ SESSION : "owns"
    USER ||--o{ ORDER : "places"
    USER ||--o{ PRODUCT : "creates (createdBy)"
    USER ||--o| MEDIA : "avatar"
    USER ||--o{ PAYMENT_TRANSACTION : "initiates"

    PRODUCT ||--o{ ORDER_ITEM : "ordered as"
    PRODUCT ||--o{ MEDIA : "gallery"
    PRODUCT }o--o{ CATEGORY : "product_categories"

    ORDER ||--o{ ORDER_ITEM : "contains"
    ORDER ||--o{ PAYMENT_TRANSACTION : "paid by"

    PAYMENT_TRANSACTION ||--|| PAYMENT_OUTBOX_EVENT : "emits"
```

## Entities

### `projects`
| Column | Type | Notes |
| --- | --- | --- |
| `name` | `varchar(255)` | Display name |
| `public_key` | `uuid` unique | Sent as `X-Public-Key` |
| `private_key` | `uuid` unique | Internal use |

Auto-generates both keys on insert (`@BeforeInsert`).

### `users`
| Column | Type | Notes |
| --- | --- | --- |
| `email` | `varchar(255)` | Unique per project via `uq_users_project_email` |
| `password` | `text?` | `select: false`; bcrypt hash |
| `name` | `varchar(100)?` | |
| `role` | enum `user_role` | `user` \| `admin`, default `user` |
| `project_id` | `uuid` FK → projects | Tenant |
| *(relation)* | `OneToOne` → media | `avatar`, nullable |

### `sessions`
*(own id/timestamps + `deleted_at`; not `BaseEntity`)*
| Column | Type | Notes |
| --- | --- | --- |
| `hash` | `varchar(64)` unique | SHA-256 of access JWT signature (the Bearer token) |
| `refresh_signature` | `varchar(128)` indexed | Refresh JWT signature segment |
| `token` | `text` | Raw access JWT (server-side only) |
| `hash_expires_at` | `timestamp` | Access token expiry |
| `expires_at` | `timestamp` | Refresh token expiry |
| `user_id` | `uuid` FK → users | |
| `project_id` | `uuid` FK → projects | |

### `products`
| Column | Type | Notes |
| --- | --- | --- |
| `name` | `varchar(255)` | |
| `description` | `text?` | |
| `price` | `decimal(10,2)` | number via transformer |
| `stock` | `int` | default `0` |
| `project_id` | `uuid` FK → projects | Tenant |
| `created_by` | `uuid?` FK → users | Owner; `creator` relation |
| `view_count` | `int` | default `0`, incremented on detail read |
| `relevance_score` | `int` | 0–100, default `0`, admin-set |
| *(relations)* | | `media[]` (OneToMany), `categories[]` (ManyToMany) |

Index: `idx_products_project_creator (project_id, created_by)`; plus a full-text
`tsvector` over name+description (see migrations).

### `orders`
| Column | Type | Notes |
| --- | --- | --- |
| `user_id` | `uuid` FK → users | Buyer |
| `project_id` | `uuid` FK → projects | Tenant |
| `status` | enum `order_status` | `pending`/`confirmed`/`shipped`/`delivered`/`cancelled`, default `pending` |
| `total_price` | `decimal(10,2)` | Σ(unit_price × quantity) |
| *(relation)* | `OneToMany` → order_items | `items`, cascade |

Indexes: `idx_orders_project_user_created`, `idx_orders_project_created`.

### `order_items`
*(own id + created_at/updated_at; no `deleted_at`)*
| Column | Type | Notes |
| --- | --- | --- |
| `order_id` | `uuid` FK → orders | |
| `product_id` | `uuid` FK → products | |
| `quantity` | `int` | ≥ 1 |
| `unit_price` | `decimal(10,2)` | **Snapshot** of product price at order time |

Indexes: `idx_order_items_order`, `idx_order_items_product`.

### `categories`
| Column | Type | Notes |
| --- | --- | --- |
| `name` | `varchar(255)` | Unique per project (`uq_categories_project_name`) |
| `description` | `text?` | |
| `project_id` | `uuid` FK → projects | Tenant |
| *(relation)* | `ManyToMany` → products | via `product_categories` |

**Join table `product_categories`** — `category_id`, `product_id` (cascading
deletes).

### `media`
| Column | Type | Notes |
| --- | --- | --- |
| `key` | `varchar(1024)` | MinIO object key |
| `url` | `text` | Public URL at upload time |
| `mime_type` | `varchar(255)` | |
| `size` | `int` | bytes |
| `original_name` | `varchar(255)` | |
| `project_id` | `uuid` FK → projects | Tenant |
| `product_id` | `uuid?` FK → products | `ON DELETE SET NULL`; gallery |
| `display_order` | `int?` | Gallery order; `NULL` sorts last |
| `user_id` | `uuid?` FK → users | `ON DELETE SET NULL`; avatar (unique: one per user) |

Indexes: `idx_media_project_product`, `idx_media_project_user`.

### `payment_transactions`
| Column | Type | Notes |
| --- | --- | --- |
| `order_id` | `uuid` FK → orders | |
| `user_id` | `uuid` FK → users | |
| `project_id` | `uuid` FK → projects | Tenant |
| `amount` | `decimal(10,2)` | |
| `status` | enum `payment_status` | `payment_pending`/`payment_completed`/`payment_failed` |
| `processor_reference` | `varchar(255)?` | Set on success |
| `failure_reason` | `text?` | Set on failure |

### `payment_outbox_events`
| Column | Type | Notes |
| --- | --- | --- |
| `payment_transaction_id` | `uuid` unique FK → payment_transactions | OneToOne |
| `project_id` | `uuid` | Tenant |
| `status` | enum `outbox_event_status` | `outbox_pending`/`outbox_in_progress`/`outbox_processed`/`outbox_failed` |
| `payload` | `jsonb` | Snapshot `{ transactionId, orderId, amount, userId, projectId }` |
| `attempts` | `int` | default `0` |
| `last_attempted_at` | `timestamp?` | |
| `locked_until` | `timestamp?` | Lease to prevent concurrent processing |

Indexes: `idx_payment_outbox_status_created`, `idx_payment_outbox_transaction`.

## Migrations & `synchronize`

- In dev (`NODE_ENV !== 'production'`) `synchronize` is **on** (see
  `app.module.ts`), so the schema auto-syncs from entities and migrations are
  rarely needed.
- Migrations (`src/migrations/`) are the **production** path and run against the
  standalone `src/config/typeorm.config.ts` DataSource.

```
docker compose exec app npm run migration:generate   # from entity changes
docker compose exec app npm run migration:run        # apply pending
docker compose exec app npm run migration:revert     # roll back last
```

### Migration timeline (`src/migrations/`)

| Order | Migration | What it adds |
| --- | --- | --- |
| 1 | `InitialSchema` | projects, users, sessions, products, orders, order_items; `user_role` & `order_status` enums |
| 2 | `AddIndexesAndEmailUniqueness` | per-project email uniqueness + tenant-scoped indexes (products/orders/media) |
| 3 | `MediaDisplayOrderAndUserAvatar` | `media.display_order`; unique one-avatar-per-user index |
| 4 | `AddProductFullTextSearch` | `tsvector` full-text search on products |
| 5 | `AddProductViewCountAndRelevance` | `products.view_count`, `products.relevance_score` |
| 6 | `RemoveProductDisplayOrder` | drops the unused `products.display_order` |
| 7 | `AddCategoriesAndProductCategories` | `categories` + `product_categories` join table |
| 8 | `AddPaymentTables` | `payment_transactions`, `payment_outbox_events` + their enums |

Next: [Pagination →](./03-pagination.md)
