import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../users/entities/user.entity';

export class AuthUserDto {
  @ApiProperty({
    description: 'User unique identifier',
    format: 'uuid',
    example: 'a3bb189e-8bf9-3888-9912-ace4e6543002',
  })
  id: string;

  @ApiProperty({ description: 'User email address', example: 'user@example.com' })
  email: string;

  @ApiProperty({ description: 'User role within the project', enum: UserRole, example: UserRole.USER })
  role: UserRole;
}

export class AuthResponseDto {
  @ApiProperty({
    description:
      'Opaque access token: SHA256 (64-char hex) of the server-side JWT signature. Send as: Authorization: Bearer <token>.',
    example: 'ff920660f172c0acc9674a43574d1cbad083a3647aecacafb02981361145a809',
  })
  accessToken: string;

  @ApiProperty({
    description:
      'Refresh token (a JWT). Send to POST /auth/refresh to obtain a new access token.',
    example:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLWlkIn0.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
  })
  refreshToken: string;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}

export class RefreshResponseDto {
  @ApiProperty({
    description:
      'A new opaque access token (SHA256 of the JWT signature). The refresh token is unchanged and remains valid.',
    example: 'c7d8e9f0a1b2c3d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f708192a3b4c5',
  })
  accessToken: string;
}
