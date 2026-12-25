import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    description: 'Email address. Must be unique within the project.',
    example: 'user@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Password. Minimum 8 characters.',
    minLength: 8,
    example: 'password123',
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({
    description: 'Optional display name',
    example: 'Jane Doe',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;
}
