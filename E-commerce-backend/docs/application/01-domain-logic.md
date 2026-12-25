# 01 · Domain Logic

How each feature module is intended to behave. All logic is tenant-scoped (every
query filters by `projectId`) and soft-delete aware (`deletedAt: IsNull()`).

## Modules at a glance

| Module | Behavior |
| --- | --- |
| `projects` | Owns tenants and their key pairs; seeds a default project on boot. |
| `users` | Email/password users with a `role` (`user` / `admin`), unique email per project; seeds a default admin on boot. |
| `products` | Catalog CRUD, full-text search, sorting, stock, categories, and a media gallery. Ownership rules on write. |
| `categories` | Named categories, unique per project, many-to-many with products. |
| `orders` | Transactional order placement with stock locking; role-aware listing; admin status updates. |
| `payments` | **Mock** payment ledger driven by a transactional-outbox worker. |
| `media` | Uploads to MinIO; product gallery images (ordered) and single user avatars. |

## Users

- Email is unique **per project** (`uq_users_project_email`, partial on
  `deleted_at IS NULL`).
- `password` is `select: false` — excluded from normal reads; login loads it
  explicitly via `UsersService.findForAuth`.
- `role` is `user` or `admin`. Admin unlocks order-status changes, cross-user
  order/payment listings, and the product `relevanceScore` field.

## Products

`src/products/products.service.ts`

### Listing & search — `findAll`

`findAll(projectId, pagination, q?, sort?, categoryId?)` returns a
[paginated](./03-pagination.md) result and chooses a path based on inputs:

- **`q` present →** delegate to `searchByQuery` (Postgres full-text search).
- **`categoryId` present →** query-builder with an `innerJoin` on
  `product.categories`.
- **otherwise →** a plain `findAndCount`.

**Sort options** (`ProductSort` in `dto/list-products.dto.ts`):

| Value | Ordering |
| --- | --- |
| `createdAt` | `createdAt DESC` (newest first) |
| `popularity` | `viewCount DESC, createdAt DESC` |
| `relevance` | `relevanceScore DESC, createdAt DESC` |
| *(omitted, with `q`)* | `ts_rank(...) DESC` (search relevance) |
| *(omitted, no `q`)* | `createdAt DESC` |

**Two-phase retrieval.** To paginate correctly while still hydrating relations
(and ordering a product's media gallery), the service first selects a page of
**IDs** in rank order, then fetches full entities for those IDs and re-sorts them
back into rank order using a `rankMap`. Media within each product is ordered
`displayOrder ASC NULLS LAST, createdAt DESC`.

### Reads increment views

`findById` returns the product and **fire-and-forgets** a view-count increment
(it does not block the response):

```ts
async findById(id: string, projectId: string): Promise<Product> {
  const product = await this.resolveProduct(id, projectId);
  void this.productRepository.increment({ id, projectId }, 'viewCount', 1);
  return product;
}
```

### Write authorization

- **Create** attaches `createdBy = userId` and validates any `categoryIds`
  belong to the project.
- **Update / delete** require the requester to be the **owner** (`createdBy`) or
  an **admin** (`ForbiddenException` otherwise).
- **`relevanceScore`** can only be set by an **admin**.
- **Delete** is transactional: media rows are soft-deleted (and their MinIO
  objects removed afterward) and the product is `softRemove`d together.

## Orders

`src/orders/orders.service.ts`

### Creating an order — `create` (transactional)

Runs inside `dataSource.transaction`. For each requested item it locks the
product row, validates, and decrements stock; then it writes the order, its
items, a payment transaction, and an outbox event — all atomically.

```mermaid
flowchart TD
    Start([create dto, userId, projectId]) --> Loop{for each item}
    Loop --> Lock[findOne Product<br/>FOR UPDATE pessimistic_write]
    Lock --> C1{exists?}
    C1 -- no --> E1[404 NotFound]
    C1 -- yes --> C2{createdBy == userId?}
    C2 -- yes --> E2[400 cannot order own product]
    C2 -- no --> C3{stock >= quantity?}
    C3 -- no --> E3[400 insufficient stock]
    C3 -- yes --> Dec[stock -= quantity; save<br/>accumulate totalPrice<br/>snapshot unitPrice]
    Dec --> Loop
    Loop -- done --> Ord[create Order status=PENDING]
    Ord --> Items[create OrderItem per line]
    Items --> Tx[create PaymentTransaction status=PENDING]
    Tx --> Outbox[create PaymentOutboxEvent status=PENDING]
    Outbox --> Ret[return Order with items + product]
```

Key points:

- **Pessimistic write lock** per product prevents overselling under concurrency.
- **Self-order guard:** a user cannot order a product they created.
- **`unitPrice` snapshot:** the price is copied onto each `OrderItem` at purchase
  time, so later price changes never alter historical orders. `totalPrice` is the
  sum of `unitPrice × quantity`.
- The order starts `PENDING`; the outbox worker later moves it to `CONFIRMED` or
  `CANCELLED` (see below).

### Listing & status

- `findAll` (user) returns only the caller's orders; `findAllForAdmin` returns
  all orders in the project (with `user` relation). `OrdersController.findAll`
  branches on role.
- `findById` is scoped to the caller's `userId`, so users can't read others'
  orders.
- `updateStatus` is **admin-only** (`@Roles(UserRole.ADMIN)`) and sets the
  `OrderStatus`.

## Payments & outbox worker

`src/payments/` — a **mock** payment subsystem that demonstrates the
[transactional outbox](../architecture/05-techniques-and-libraries.md#transactional-outbox-payments)
pattern.

- `OrdersService.create` writes a `PaymentTransaction` (`PENDING`) and a
  `PaymentOutboxEvent` (`PENDING`) in the same transaction as the order.
- `OutboxProcessorService` polls every **5 seconds** (`setInterval`):
  1. `resetStaleLocks` — any `IN_PROGRESS` event whose `lockedUntil` has passed
     is returned to `PENDING`.
  2. Fetch up to 10 `PENDING` events (oldest first).
  3. For each, `acquireEvent` claims it under a **pessimistic write lock**:
     sets `IN_PROGRESS`, `attempts += 1`, `lastAttemptedAt`, and
     `lockedUntil = now + 30s`.
  4. `POST` to the internal mock processor (`axios`).
     - **Success →** transaction `COMPLETED` (+ processor reference), event
       `PROCESSED`, order `CONFIRMED`.
     - **Failure →** transaction `FAILED` (+ reason), event `FAILED`, order
       `CANCELLED`, and **stock is restored** by re-incrementing each line item.
- `PaymentsService` exposes read endpoints: a user sees their own transactions;
  an admin sees all (with `user`).

## Media

`src/media/` — files are uploaded to MinIO; the DB stores a `Media` row with the
object `key`, public `url`, `mimeType`, `size`, and `originalName`. A media row
belongs to **either** a product (`productId`, gallery, with `displayOrder`) **or**
a user (`userId`, avatar — at most one per user). FKs use `ON DELETE SET NULL`.

Next: [Database Schema →](./02-database-schema.md)
