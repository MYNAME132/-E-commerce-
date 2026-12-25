# 03 · Pagination

All list endpoints use one shared pagination convention: **1-based pages** with
a capped page size, returning items alongside totals. The pieces live in
`src/common`.

## Input — `PaginationDto`

`src/common/dto/pagination.dto.ts`

```ts
export class PaginationDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit: number = 20;
}
```

| Query param | Rules | Default |
| --- | --- | --- |
| `page` | integer ≥ 1 (1-based) | `1` |
| `limit` | integer 1–100 | `20` |

`@Type(() => Number)` coerces the raw query-string values into numbers before
validation. Feature-specific list DTOs **extend** this class to add filters —
e.g. `ListProductsDto` adds `q`, `sort`, and `categoryId`
(see [DTOs & Validation](./04-dtos-and-validation.md)).

## Helpers — `getSkip` / `buildPage`

`src/common/utils/paginate.ts`

```ts
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Offset for a 1-based page/limit pair. */
export function getSkip(pagination: PaginationDto): number {
  return (pagination.page - 1) * pagination.limit;
}

/** Wraps a page of rows + total count in the standard paginated envelope. */
export function buildPage<T>(items: T[], total: number, pagination: PaginationDto): Paginated<T> {
  return {
    items,
    total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: Math.ceil(total / pagination.limit),
  };
}
```

## The standard service pattern

Combine `findAndCount` + `getSkip` + `buildPage`. Example from
`OrdersService.findAll`:

```ts
const [items, total] = await this.orderRepository.findAndCount({
  where: { userId, projectId, deletedAt: IsNull() },
  relations: ['items', 'items.product'],
  order: { createdAt: 'DESC' },
  skip: getSkip(pagination),
  take: pagination.limit,
});

return buildPage(items, total, pagination);
```

> **Products are special.** Because product listing hydrates relations and ranks
> results (full-text / popularity / relevance), `ProductsService` paginates a set
> of **IDs** first, then loads full entities for that page and re-sorts them into
> rank order. It still returns the same `Paginated<T>` shape via `buildPage`. See
> [Domain Logic](./01-domain-logic.md#listing--search--findall).

## Output shape

A paginated response (inside the global `{ success, data }` envelope) looks like:

```json
{
  "success": true,
  "data": {
    "items": [ /* ... */ ],
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

## Documenting it in Swagger — `createPaginatedDto`

`src/common/dto/paginated-response.dto.ts` is a generic factory that builds a
typed paginated DTO so Swagger can describe the `items` element type:

```ts
export function createPaginatedDto<T>(ItemDto: Type<T>) {
  class PaginatedDto {
    @ApiProperty({ type: [ItemDto] }) items!: T[];
    @ApiProperty() total!: number;
    @ApiProperty() page!: number;
    @ApiProperty() limit!: number;
    @ApiProperty() totalPages!: number;
  }
  return PaginatedDto;
}
```

Each module subclasses it, e.g.:

```ts
export class PaginatedOrdersDto extends createPaginatedDto(Order) {}
export class PaginatedProductsDto extends createPaginatedDto(Product) {}
```

Next: [DTOs & Validation →](./04-dtos-and-validation.md)
