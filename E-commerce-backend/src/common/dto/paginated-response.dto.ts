import { ApiProperty } from '@nestjs/swagger';
import { Type } from '@nestjs/common';

export function createPaginatedDto<T>(ItemDto: Type<T>) {
  class PaginatedDto {
    @ApiProperty({ type: [ItemDto], description: 'Array of items for the current page' })
    items!: T[];

    @ApiProperty({ description: 'Total number of matching records', example: 42 })
    total!: number;

    @ApiProperty({ description: 'Current page number (1-based)', example: 1 })
    page!: number;

    @ApiProperty({ description: 'Number of items per page', example: 20 })
    limit!: number;

    @ApiProperty({ description: 'Total number of pages', example: 3 })
    totalPages!: number;
  }

  return PaginatedDto;
}
