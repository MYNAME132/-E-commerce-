# 05 · Response Envelope

Every **successful** response is wrapped in a consistent envelope so clients can
rely on one shape across all endpoints.

## The wrapper

`src/common/interceptors/response.interceptor.ts` is registered globally in
`src/main.ts` and maps every handler's return value into `{ success, data }`:

```ts
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data) => ({ success: true, data })),
    );
  }
}
```

So a controller returning a `Product` produces:

```json
{
  "success": true,
  "data": {
    "id": "a3bb189e-8bf9-3888-9912-ace4e6543002",
    "name": "Widget Pro",
    "price": 49.99,
    "stock": 100
  }
}
```

A paginated list nests its page under `data` (see
[Pagination](./03-pagination.md#output-shape)).

## Rules for contributors

- **Return raw payloads.** Services and controllers return the plain entity,
  array, or paginated object — **never** wrap in `{ success, data }` manually;
  the interceptor does it exactly once.
- **Swagger describes `data` only.** OpenAPI schemas (`@ApiOkResponse`,
  `@ApiCreatedResponse`, etc.) document the *inner* payload type. The top-level
  `{ success, data }` wrapper is noted in the API description in `main.ts`, not
  repeated on every schema.

## Errors

Error responses are **not** wrapped by `ResponseInterceptor` (it only runs on the
success path). They use NestJS's standard `HttpException` shape. Exceptions thrown
by services map to familiar statuses, for example:

| Exception | Status | Example source |
| --- | --- | --- |
| `UnauthorizedException` | 401 | missing `X-Public-Key`, invalid/expired token |
| `ForbiddenException` | 403 | non-admin editing another user's product |
| `NotFoundException` | 404 | order/product not found in this project |
| `BadRequestException` | 400 | insufficient stock, invalid category IDs, validation failures |
| `ConflictException` | 409 | registering an email already used in the project |

## Request logging

The companion `LoggingInterceptor` (also global) logs each request and its
duration, **masking** sensitive body keys (`password`, `token`, `refreshToken`,
`accessToken`) as `***` so secrets never reach the logs.

← Back to the [Application Guide index](./README.md) · or the
[Architecture section](../architecture/README.md)
