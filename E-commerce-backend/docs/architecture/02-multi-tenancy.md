# 02 · Multi-Tenancy

A single running instance of this backend serves many isolated stores. The unit
of isolation is a **`Project`** — "project" and "tenant" are the same thing
throughout the codebase.

## The tenant key pair

`src/projects/entities/project.entity.ts`

```ts
@Entity('projects')
export class Project extends BaseEntity {
  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ name: 'public_key', type: 'uuid', unique: true })
  publicKey!: string;   // sent by clients as the X-Public-Key header

  @Column({ name: 'private_key', type: 'uuid', unique: true })
  privateKey!: string;  // reserved for internal service-to-service use

  @BeforeInsert()
  generateKeys() {
    if (!this.publicKey) { this.publicKey = randomUUID(); }
    if (!this.privateKey) { this.privateKey = randomUUID(); }
  }
}
```

Both keys are UUIDs, generated automatically on insert via a `@BeforeInsert`
hook. The **public key** identifies the tenant on every inbound request; the
**private key** is reserved for trusted internal calls.

## How a request is bound to a tenant

`ProjectGuard` (`src/common/guards/project.guard.ts`) is registered **globally**
as an `APP_GUARD` in `src/app.module.ts`, so it runs on every request unless the
route is marked `@Public()`.

```ts
async canActivate(context: ExecutionContext): Promise<boolean> {
  const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [...]);
  if (isPublic) { return true; }

  const request = context.switchToHttp().getRequest();
  const publicKey = request.headers['x-public-key'];
  if (!publicKey) {
    throw new UnauthorizedException('X-Public-Key header is required');
  }

  const project = await this.projectsService.findByPublicKey(publicKey);
  if (!project) {
    throw new UnauthorizedException('Invalid public key');
  }

  request.project = project;   // attached for the rest of the request
  return true;
}
```

Controllers then read the resolved tenant through the `@CurrentProject()`
param decorator (`src/common/decorators/current-project.decorator.ts`):

```ts
@Get(':id')
findOne(@Param('id') id: string, @CurrentProject() project: Project) {
  return this.ordersService.findById(id, user.id, project.id);
}
```

## Tenant isolation is enforced in the service layer

> **There is no automatic row-level filter.** Isolation is a convention the
> service layer must uphold: **every query includes `projectId` in its `where`
> clause.**

For example, `OrdersService.findById`:

```ts
const order = await this.orderRepository.findOne({
  where: { id, userId, projectId, deletedAt: IsNull() },
  relations: ['items', 'items.product'],
});
```

When adding any new query, always scope by `projectId` (and, for soft-delete,
`deletedAt: IsNull()` — see [Techniques](./05-techniques-and-libraries.md)).
Every domain entity carries a `projectId` column plus tenant-scoped indexes such
as `idx_orders_project_user_created` and `uq_users_project_email`
(email is unique *per project*, not globally).

## Startup seeding

To make a fresh deployment usable, two `onModuleInit` seeders run at boot,
driven by `.env` values loaded in `src/config/configuration.ts`:

- `ProjectsService.onModuleInit` creates a default `Project` from
  `DEFAULT_PROJECT_NAME` / `DEFAULT_PROJECT_PUBLIC_KEY` if one does not exist.
- `UsersService.onModuleInit` creates a default admin from
  `DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD`, attached to that project.

Both seeders are no-ops when the corresponding env vars are unset.

## Request shape summary

Every non-`@Public()` request must send:

| Header | Purpose |
| --- | --- |
| `X-Public-Key: <uuid>` | Selects the tenant (required by `ProjectGuard`) |
| `Authorization: Bearer <accessToken>` | Authenticates the user (required by `JwtAuthGuard` on protected routes) |

Next: [Authentication →](./03-authentication.md)
