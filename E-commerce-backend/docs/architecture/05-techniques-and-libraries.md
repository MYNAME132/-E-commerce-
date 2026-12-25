# 05 · Techniques & Libraries

A reference for the recurring patterns in this codebase — what each technique is,
where it lives, and why it is used.

## Patterns

| Technique | Where | Why |
| --- | --- | --- |
| **Opaque token over JWT** | `auth.service.ts`, `jwt-auth.guard.ts` | Revocable sessions + raw JWTs never leave the server. See [Authentication](./03-authentication.md). |
| **Multi-tenant scoping** | every service `where` clause; `project.guard.ts` | Isolate tenants without a row-level security layer. See [Multi-Tenancy](./02-multi-tenancy.md). |
| **Soft delete everywhere** | `BaseEntity` `@DeleteDateColumn`; `softRemove`/`softDelete` | Keep history/auditability; nothing is physically removed. |
| **Pessimistic write locks** | `OrdersService.create`, `OutboxProcessorService.acquireEvent` | Prevent overselling and double-processing under concurrency. |
| **Transactional writes** | `DataSource.transaction(...)` across auth/orders/payments | Keep multi-row mutations atomic. |
| **Transactional outbox** | `payments/` + `OutboxProcessorService` | Reliably trigger async work (payment) committed in the same TX as the order. |
| **Full-text search** | `ProductsService.searchByQuery` | Rank catalog search in Postgres, no external search engine. |
| **DTO whitelisting** | global `ValidationPipe` in `main.ts` | Reject unknown/invalid input before it reaches a controller. |
| **Response envelope** | `ResponseInterceptor` | One consistent success shape for all endpoints. |
| **Rate limiting** | `UserThrottlerGuard` | Throttle abusive clients per token/IP. |
| **Decimal transformer** | money columns on Product/Order/OrderItem/PaymentTransaction | Postgres returns `decimal` as a string; `parseFloat` it back to a JS `number`. |

## Soft delete

All domain entities extend `BaseEntity` (`src/common/entities/base.entity.ts`),
which adds `id` (uuid), `createdAt`, `updatedAt`, and a `@DeleteDateColumn`
`deletedAt`. Deletes set `deletedAt` instead of removing the row, and **every
read must filter `deletedAt: IsNull()`** (TypeORM applies this automatically for
repository `find*` calls on entities with a delete-date column, and the code also
states it explicitly in `where` clauses). Unique indexes are partial
(`WHERE deleted_at IS NULL`) so a soft-deleted row doesn't block re-creation.

> Two entities intentionally differ: `OrderItem` has **no** `deletedAt` (line
> items live and die with their order), and `Session` manages its own timestamps
> but keeps a `deletedAt` for logout/revocation.

## Pessimistic locking (no overselling)

`OrdersService.create` locks each product row `FOR UPDATE` before checking and
decrementing stock, so two concurrent orders cannot both pass the stock check:

```ts
const product = await manager.findOne(Product, {
  where: { id: item.productId, projectId, deletedAt: IsNull() },
  lock: { mode: 'pessimistic_write' },
});
// ... validate stock ...
product.stock -= item.quantity;
await manager.save(product);
```

The outbox worker uses the same mechanism to claim an event exactly once
(`acquireEvent`). See [Domain Logic](../application/01-domain-logic.md).

## Transactional outbox (payments)

Order creation and the "please charge this" signal are committed in the **same**
database transaction. A background poller then performs the side effect. This
guarantees the payment is attempted iff the order was persisted — no lost or
phantom charges.

```mermaid
flowchart LR
    A[OrdersService.create TX] -->|same commit| B[(payment_outbox_events<br/>status=PENDING)]
    P[OutboxProcessorService<br/>setInterval 5s] -->|pessimistic claim| B
    P -->|POST| C[mock processor]
    C -->|success| D[tx=COMPLETED<br/>order=CONFIRMED<br/>event=PROCESSED]
    C -->|failure| E[tx=FAILED<br/>order=CANCELLED<br/>restore stock<br/>event=FAILED]
```

Details and the stale-lock reset are documented in
[Domain Logic](../application/01-domain-logic.md#payments--outbox-worker).

## PostgreSQL full-text search

`ProductsService.searchByQuery` builds a `tsvector` over name+description and
matches it with `websearch_to_tsquery` (so clients get phrase, `-exclude`, and
`+require` syntax for free), ranking by `ts_rank` when no explicit sort is given:

```sql
to_tsvector('english', coalesce(product.name,'') || ' ' || coalesce(product.description,''))
  @@ websearch_to_tsquery('english', :q)
-- default ordering:
ts_rank(<vec>, <tsq>) DESC
```

## Key libraries

| Library | Role |
| --- | --- |
| `@nestjs/passport`, `passport`, `passport-jwt` | JWT strategy plumbing |
| `@nestjs/jwt` | Sign/verify/decode JWTs |
| `bcrypt` | Password hashing (`bcrypt.hash(pw, 10)`, `bcrypt.compare`) |
| Node `crypto` | `sha256` of the JWT signature for the opaque token |
| `class-validator` / `class-transformer` | DTO validation + payload coercion |
| `@nestjs/throttler` | Rate limiting |
| `typeorm` | ORM, migrations, transactions, pessimistic locks, soft delete |
| `@nestjs/swagger` | OpenAPI docs at `/swagger` |
| `axios` | Outbox worker → mock processor HTTP call |

← Back to the [Architecture index](./README.md) · or continue to the
[Application Guide →](../application/README.md)
