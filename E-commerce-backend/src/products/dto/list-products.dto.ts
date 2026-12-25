import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';

export enum ProductSort {
  CREATED = 'createdAt',
  POPULARITY = 'popularity',
  RELEVANCE = 'relevance',
}

export class ListProductsDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Full-text search query. Supports phrases ("red shoes"), exclusions (-word), and required terms (+word).',
    example: 'running shoes',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  q?: string;

  @ApiPropertyOptional({
    description: 'Sort order. `createdAt` = newest first; `popularity` = most viewed first; `relevance` = admin-set score. Defaults to storefront display order when omitted.',
    enum: ProductSort,
    example: ProductSort.POPULARITY,
  })
  @IsOptional()
  @IsEnum(ProductSort)
  sort?: ProductSort;

  @ApiPropertyOptional({
    description: 'Filter products by category UUID. Returns only products belonging to the specified category.',
    format: 'uuid',
    example: 'd290f1ee-6c54-4b01-90e6-d701748f0851',
  })
  @IsOptional()
  @IsUUID('4')
  categoryId?: string;
}
