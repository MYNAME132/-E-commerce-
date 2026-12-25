import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class UploadMediaDto {
  @ApiPropertyOptional({
    description: 'Product to associate this file with. Mutually exclusive with userId.',
    format: 'uuid',
    example: 'ba5c2ce9-a002-4ff7-b376-f6dfde86b0ce',
  })
  @IsOptional()
  @IsUUID()
  productId?: string;

  @ApiPropertyOptional({
    description: 'User to associate this file with (e.g. avatar). Mutually exclusive with productId.',
    format: 'uuid',
    example: 'a3bb189e-8bf9-3888-9912-ace4e6543002',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    description: 'Display order within a product\'s media gallery. Lower numbers appear first. Only meaningful when productId is set.',
    minimum: 0,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;
}
