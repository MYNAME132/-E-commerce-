import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class UpdateProductDto {
  @ApiPropertyOptional({ description: 'New product name', example: 'Widget Pro Max' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ description: 'New product description', example: 'An upgraded premium-grade widget.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'New unit price', example: 59.99 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  price?: number;

  @ApiPropertyOptional({ description: 'New stock quantity', minimum: 0, example: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock?: number;

  @ApiPropertyOptional({
    description: 'Admin-only. Relevance score (0–100). Higher values surface the product more prominently in relevance-sorted listings.',
    minimum: 0,
    maximum: 100,
    example: 75,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  relevanceScore?: number;

  @ApiPropertyOptional({
    description: 'UUIDs of categories to assign to this product. Pass an empty array to remove all categories. Omit to leave categories unchanged.',
    type: [String],
    format: 'uuid',
    example: ['d290f1ee-6c54-4b01-90e6-d701748f0851'],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  categoryIds?: string[];
}
