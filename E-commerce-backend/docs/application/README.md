# Application Guide

How the application is intended to work — the behavior of each feature, the data
model behind it, and the shared conventions (pagination, DTOs, response shape)
that every endpoint follows.

1. [Domain Logic](./01-domain-logic.md) — what each module does; deep-dives on order creation and product search.
2. [Database Schema](./02-database-schema.md) — the full data model, per-entity columns, and migration history.
3. [Pagination](./03-pagination.md) — the one pagination convention used everywhere.
4. [DTOs & Validation](./04-dtos-and-validation.md) — how input is validated and shaped.
5. [Response Envelope](./05-response-envelope.md) — the `{ success, data }` wrapper.

> For how requests are authenticated and routed before reaching this logic, see
> the [Architecture](../architecture/README.md) section.
