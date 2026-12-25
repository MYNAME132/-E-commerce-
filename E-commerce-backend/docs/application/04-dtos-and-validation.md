# 04 · DTOs & Validation

Every request body and query is validated and shaped by a DTO before it reaches
a controller. DTOs use `class-validator` decorators and are enforced by a global
`ValidationPipe`.

## The global ValidationPipe

`src/main.ts`

```ts
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,            // strip properties with no validation decorator
    forbidNonWhitelisted: true, // ...and reject the request if any are present
    transform: true,            // instantiate the DTO class + coerce types
  }),
);
```

What this means in practice:

- **Unknown fields are rejected.** Sending a body property that isn't on the DTO
  returns `400`, not a silent drop.
- **Types are coerced.** Combined with `@Type(() => Number)`, query strings like
  `?page=2` arrive as real numbers.
- **DTOs are real class instances** inside controllers, so transformers and
  nested validation run.

## Decorators used across the codebase

| Decorator | Purpose |
| --- | --- |
| `@IsString`, `@IsNotEmpty`, `@MinLength`, `@MaxLength` | String constraints |
| `@IsEmail` | Email format |
| `@IsInt`, `@IsNumber({ maxDecimalPlaces })`, `@Min`, `@Max`, `@IsPositive` | Numeric constraints |
| `@IsUUID`, `@IsUUID('4', { each: true })` | UUID (single / array) |
| `@IsEnum` | Enum membership |
| `@IsArray`, `@ArrayMinSize` | Array constraints |
| `@IsOptional` | Field may be omitted |
| `@ValidateNested({ each: true })` + `@Type(() => Dto)` | Validate nested objects/arrays |
| `@Type(() => Number)` | Coerce query/string input to number (class-transformer) |

## Representative DTOs

### `RegisterDto` / `LoginDto`

```ts
export class RegisterDto {
  @IsEmail() email: string;
  @IsString() @MinLength(8) password: string;
  @IsOptional() @IsString() @IsNotEmpty() name?: string;
}
```

### `CreateProductDto`

```ts
export class CreateProductDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsOptional() @IsString() description?: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @IsPositive() price!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) stock?: number;
  @IsOptional() @IsArray() @IsUUID('4', { each: true }) categoryIds?: string[];
}
```

### `ListProductsDto` (extends `PaginationDto`)

Filters layered on top of the shared pagination inputs:

```ts
export enum ProductSort { CREATED = 'createdAt', POPULARITY = 'popularity', RELEVANCE = 'relevance' }

export class ListProductsDto extends PaginationDto {
  @IsOptional() @IsString() @MinLength(1) q?: string;        // full-text query
  @IsOptional() @IsEnum(ProductSort) sort?: ProductSort;     // ordering
  @IsOptional() @IsUUID('4') categoryId?: string;            // category filter
}
```

### `CreateOrderDto` (nested validation)

```ts
export class CreateOrderItemDto {
  @IsUUID() productId: string;
  @Type(() => Number) @IsInt() @Min(1) quantity: number;
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
```

`@ValidateNested` + `@Type` ensure each element of `items` is itself validated as
a `CreateOrderItemDto`.

## Conventions

- **Partial updates:** update DTOs make fields `@IsOptional()`, and services only
  apply a field when `dto.field !== undefined` (see `ProductsService.update`).
- **Swagger:** DTOs and entities are annotated with `@ApiProperty` /
  `@ApiPropertyOptional`; keep new endpoints documented to match. Swagger
  describes the inner `data` payload only — see
  [Response Envelope](./05-response-envelope.md).

Next: [Response Envelope →](./05-response-envelope.md)
