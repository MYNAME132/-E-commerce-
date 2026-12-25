import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateMeDto {
  @ApiPropertyOptional({
    description: 'New display name',
    example: 'Jane Smith',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;
}
