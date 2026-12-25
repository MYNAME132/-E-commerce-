# 03 · Authentication

> You may have heard this called the project's "SSO". It is **not** federated
> single-sign-on. It is a custom, session-backed **opaque-token-over-JWT**
> scheme, scoped per tenant. This page documents what it actually does.

## The core idea

When a client logs in it receives an `accessToken`. **That string is not a JWT.**
It is the **SHA-256 hash of the JWT's signature segment**. The real signed JWT
is stored server-side in the `sessions` table, keyed by that hash.

Why do it this way?

- **Revocable tokens.** Logout (or expiry) deletes the session row, instantly
  invalidating the opaque token — you don't get this with stateless JWTs.
- **Raw JWTs never leave the server.** The signed token (and its claims) stay in
  the database; only an opaque 64-char hex hash is exposed to clients and logs.
- **Fast lookups.** The hash is a unique, indexed column.

## What the client holds vs. what the server stores

| Token | Client sees | Server stores |
| --- | --- | --- |
| **Access** | `SHA256(jwt.signature)` — 64-char hex (sent as `Bearer`) | the raw access JWT in `sessions.token`, plus the hash in `sessions.hash` |
| **Refresh** | the full refresh JWT | the refresh JWT's signature segment in `sessions.refresh_signature` |

## Token construction

`src/auth/auth.service.ts`

The access JWT payload binds the user, tenant, role, and the refresh token it was
issued alongside (`refresh_sign`):

```ts
private buildAccessToken(user: User, refreshSignature: string) {
  const accessToken = this.jwtService.sign(
    { sub: user.id, email: user.email, role: user.role,
      projectId: user.projectId, refresh_sign: refreshSignature },
    { secret: jwtSecret, expiresIn: accessExpiresIn },  // default 10m
  );

  const signature = accessToken.split('.').pop() as string;
  const hash = this.sha256(signature);                   // <-- the opaque token
  const hashExpiresAt = new Date(decoded.exp * 1000);
  return { accessToken, hash, hashExpiresAt };
}
```

`issueTokens` builds both tokens, persists a `Session`, and returns the hash as
`accessToken`:

```ts
const session = manager.create(Session, {
  hash: access.hash,
  refreshSignature: refresh.refreshSignature,
  token: access.accessToken,          // raw JWT, never returned to client
  hashExpiresAt: access.hashExpiresAt,
  expiresAt: refresh.expiresAt,
  userId: user.id,
  projectId: user.projectId,
});
await manager.save(session);

return {
  accessToken: access.hash,           // opaque hash
  refreshToken: refresh.refreshToken, // real JWT
  user: { id, email, role },
};
```

## The Session entity

`src/auth/entities/session.entity.ts` — note it does **not** extend
`BaseEntity`; it declares its own id/timestamps (including a `deletedAt` for soft
revocation).

| Column | Type | Meaning |
| --- | --- | --- |
| `hash` | `varchar(64)`, unique | SHA-256 of the access JWT signature — the opaque Bearer token |
| `refresh_signature` | `varchar(128)`, indexed | Signature segment of the refresh JWT — locates/validates/revokes it |
| `token` | `text` | The raw access JWT, server-side only |
| `hash_expires_at` | `timestamp` | Access token expiry |
| `expires_at` | `timestamp` | Refresh token expiry |
| `user_id` | uuid FK → `users` | Owner |
| `project_id` | uuid FK → `projects` | Tenant scope |

## Flows

### Register — `POST /auth/register`

1. `ProjectGuard` resolves the tenant from `X-Public-Key`.
2. Reject if the email already exists for this project.
3. In a transaction: `bcrypt.hash(password, 10)`, create the `User`, then
   `issueTokens`.
4. A unique-violation (`23505`) race is caught and surfaced as
   `ConflictException`.

### Login — `POST /auth/login`

1. Load the user **with** the `password` column (normally `select: false`) via
   `UsersService.findForAuth`.
2. `bcrypt.compare(password, user.password)`; fail → `401`.
3. `issueTokens` inside a transaction.

### Refresh — `POST /auth/refresh`

1. `jwtService.verify` the refresh token's signature/expiry.
2. Extract its signature segment and find a live `Session`
   (`refreshSignature` + `projectId` + `deletedAt IS NULL` + not expired).
3. Build a **new** access token (reusing the same `refresh_sign`) and update the
   session's `hash` / `token` / `hashExpiresAt`.
4. Return the new `accessToken` (hash). The refresh token itself is unchanged.

### Logout — `POST /auth/logout`

Soft-deletes the session by `{ hash, projectId }`:

```ts
async logout(hash: string, projectId: string): Promise<void> {
  await this.sessionRepository.softDelete({ hash, projectId });
}
```

## Login + authenticated request (sequence)

```mermaid
sequenceDiagram
    actor Client
    participant PG as ProjectGuard
    participant AC as AuthController/Service
    participant DB as sessions (Postgres)
    participant JG as JwtAuthGuard
    participant JS as JwtStrategy
    participant Ctl as Protected Controller

    Note over Client,AC: Login
    Client->>PG: POST /auth/login + X-Public-Key + {email,password}
    PG->>PG: resolve Project → request.project
    PG->>AC: forward
    AC->>AC: bcrypt.compare, sign access+refresh JWTs
    AC->>DB: INSERT session {hash, token(JWT), refresh_signature, ...}
    AC-->>Client: { accessToken: hash, refreshToken: JWT, user }

    Note over Client,Ctl: Authenticated request
    Client->>PG: GET /orders + X-Public-Key + Bearer <hash>
    PG->>PG: resolve Project → request.project
    PG->>JG: forward
    JG->>DB: find session by (hash, projectId, not expired, not deleted)
    DB-->>JG: session (raw JWT)
    JG->>JG: request.jwt = session.token
    JG->>JS: validate injected JWT
    JS->>JS: load User by payload.sub/projectId → request.user
    JS->>Ctl: handler runs with @CurrentUser + @CurrentProject
    Ctl-->>Client: { success: true, data }
```

See [Request & Data Flow](./04-request-data-flow.md) for the full guard order and
how `JwtAuthGuard` hands the raw JWT to Passport.

Next: [Request & Data Flow →](./04-request-data-flow.md)
