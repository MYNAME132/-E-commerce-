import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class RefreshDto {
  @ApiProperty({
    description: 'Refresh token received from the register/login response.',
    example: 'a1b02c68b2979bd2cde652640290a50fc2ed0cd2783f9a7f0cfb4ee7903604e5',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
