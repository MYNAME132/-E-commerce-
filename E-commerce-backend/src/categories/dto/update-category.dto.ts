import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateCategoryDto {
  @ApiPropertyOptional({ description: 'New category name. Must be unique within the project.', example: 'Consumer Electronics' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'New category description', example: 'Consumer-grade electronic devices' })
  @IsOptional()
  @IsString()
  description?: string;
}
