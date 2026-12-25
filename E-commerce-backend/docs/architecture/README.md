# Architecture

This section explains how the backend is structured and secured, and the
techniques used to get there. Read the pages in order for a top-down tour, or
jump to a topic.

1. [Overview](./01-overview.md) — the system at a glance: modules and tech stack.
2. [Multi-Tenancy](./02-multi-tenancy.md) — how one deployment serves many isolated tenants.
3. [Authentication](./03-authentication.md) — the opaque-token-over-JWT scheme and session store.
4. [Request & Data Flow](./04-request-data-flow.md) — what happens to a request from the wire to the response.
5. [Techniques & Libraries](./05-techniques-and-libraries.md) — the patterns and packages used across the codebase.

## The two ideas to understand first

Everything else builds on these two decisions:

- **A tenant is a `Project`.** Every request identifies its tenant with an
  `X-Public-Key` header, and every row in the database carries a `projectId`.
  See [Multi-Tenancy](./02-multi-tenancy.md).
- **The token the client holds is not the JWT.** Clients receive an opaque
  hash; the real signed JWT lives server-side in the `sessions` table. This
  makes tokens revocable and keeps raw JWTs out of client storage and logs.
  See [Authentication](./03-authentication.md).
