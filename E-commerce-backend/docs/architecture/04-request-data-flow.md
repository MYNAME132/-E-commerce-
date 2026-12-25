# 04 · Request & Data Flow

This page traces a request end-to-end and shows the order in which guards,
strategies, and interceptors run.

## The pipeline

```mermaid
sequenceDiagram
    actor Client
    participant TG as UserThrottlerGuard (global)
    participant PG as ProjectGuard (global)
    participant JG as JwtAuthGuard (per-route)
    participant JS as JwtStrategy (passport)
    participant RG as RolesGuard (per-route)
    participant Ctl as Controller
    participant Svc as Service
    participant RI as ResponseInterceptor (global)

    Client->>TG: HTTP request
    TG->>TG: rate-limit by Bearer token, else by IP
    TG->>PG: ok
    PG->>PG: X-Public-Key → request.project (skipped if @Public)
    PG->>JG: ok
    JG->>JG: hash → live Session → request.jwt = session.token
    JG->>JS: AuthGuard('jwt')
    JS->>JS: read request.jwt → verify → load User → request.user
    JS->>RG: ok
    RG->>RG: compare @Roles(...) to request.user.role
    RG->>Ctl: ok
    Ctl->>Svc: call, scoped by project.id (+ user.id)
    Svc-->>Ctl: raw payload
    Ctl-->>RI: raw payload
    RI-->>Client: { success: true, data: payload }
```

## Step by step

### 1. `UserThrottlerGuard` (global)

`src/common/guards/throttler.guard.ts` — extends `@nestjs/throttler`'s
`ThrottlerGuard` (configured `ttl: 60000ms`, `limit: 60` in `app.module.ts`). It
tracks clients by access token when present, falling back to IP:

```ts
protected async getTracker(req: Request): Promise<string> {
  const auth = req.headers['authorization'];
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7);               // per-token limiting
  }
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}
```

### 2. `ProjectGuard` (global)

Resolves the tenant from `X-Public-Key` into `request.project`, or short-circuits
for `@Public()` routes. See [Multi-Tenancy](./02-multi-tenancy.md).

### 3. `JwtAuthGuard` (per-route)

`src/common/guards/jwt-auth.guard.ts` — applied with
`@UseGuards(JwtAuthGuard, ...)`. It turns the opaque Bearer hash into a real JWT:

```ts
const hash = authHeader.slice(7);
const project = request.project;        // set by ProjectGuard

const session = await this.sessionRepository.findOne({
  where: { hash, projectId: project.id, deletedAt: IsNull(),
           hashExpiresAt: MoreThan(new Date()) },
});
if (!session) { throw new UnauthorizedException('Invalid or expired token'); }

request.jwt = session.token;            // inject raw JWT for Passport
return (await super.canActivate(context)) as boolean;
```

### 4. `JwtStrategy` (Passport)

`src/auth/strategies/jwt.strategy.ts` — its custom extractor prefers the JWT
injected by `JwtAuthGuard`, then falls back to the Authorization header:

```ts
jwtFromRequest: (req: Request) => {
  const injected = (req as { jwt?: string }).jwt;
  if (injected) { return injected; }
  return ExtractJwt.fromAuthHeaderAsBearerToken()(req);
}
```

`validate()` loads the `User` by `payload.sub` scoped to `payload.projectId`;
Passport attaches it to `request.user` (exposed via `@CurrentUser()`).

### 5. `RolesGuard` (per-route)

`src/common/guards/roles.guard.ts` — if the handler/class has `@Roles(...)`
metadata, it checks `request.user.role` against it, throwing `403` on mismatch.
Routes without `@Roles` pass straight through.

### 6. Controller → Service

The controller pulls `@CurrentUser()` and `@CurrentProject()` and delegates to a
service, which scopes every query by `projectId` (and often `userId`). Some
result shaping happens in the controller — e.g. `OrdersController.findAll`
branches on role:

```ts
if (user.role === UserRole.ADMIN) {
  return this.ordersService.findAllForAdmin(project.id, pagination);
}
return this.ordersService.findAll(user.id, project.id, pagination);
```

### 7. Interceptors (global)

Registered in `src/main.ts` as
`app.useGlobalInterceptors(new LoggingInterceptor(), new ResponseInterceptor())`:

- **`LoggingInterceptor`** logs `→ METHOD url` and `← METHOD url status (ms)`,
  **masking** sensitive body keys (`password`, `token`, `refreshToken`,
  `accessToken`) as `***`.
- **`ResponseInterceptor`** wraps the handler's return value as
  `{ success: true, data }`. See [Response Envelope](../application/05-response-envelope.md).

The global `ValidationPipe` (also in `main.ts`) validates/transforms the DTO
*before* the controller body runs — see
[DTOs & Validation](../application/04-dtos-and-validation.md).

## Guard scope cheat-sheet

| Guard | Scope | Registered where |
| --- | --- | --- |
| `UserThrottlerGuard` | Global | `APP_GUARD` in `app.module.ts` |
| `ProjectGuard` | Global (skip with `@Public()`) | `APP_GUARD` in `app.module.ts` |
| `JwtAuthGuard` | Per-route/controller | `@UseGuards(...)` |
| `RolesGuard` | Per-route/controller (acts only with `@Roles`) | `@UseGuards(...)` |

> **Public product reads:** `GET /products` endpoints still require
> `X-Public-Key` (they are *not* `@Public()`), but they skip `JwtAuthGuard` so
> anonymous visitors can browse the catalog.

Next: [Techniques & Libraries →](./05-techniques-and-libraries.md)
