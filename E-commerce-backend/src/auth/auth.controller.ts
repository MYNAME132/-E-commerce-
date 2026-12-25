import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { AuthResponseDto, RefreshResponseDto } from './dto/auth-response.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CurrentProject } from '../common/decorators/current-project.decorator';
import { User } from '../users/entities/user.entity';
import { Project } from '../projects/entities/project.entity';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Throttle({ global: { ttl: 60000, limit: 10 } })
  @ApiSecurity('X-Public-Key')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Creates a new user account scoped to the project identified by X-Public-Key and returns an access/refresh token pair.',
  })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'User created. Returns token pair and basic user info.' })
  @ApiConflictResponse({ description: 'A user with this email already exists in the project.' })
  @ApiUnauthorizedResponse({ description: 'Invalid or missing X-Public-Key header.' })
  register(@Body() dto: RegisterDto, @CurrentProject() project: Project) {
    return this.authService.register(dto, project);
  }

  @Post('login')
  @Throttle({ global: { ttl: 60000, limit: 10 } })
  @ApiSecurity('X-Public-Key')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login',
    description:
      'Authenticates a user against the project identified by X-Public-Key and returns a fresh access/refresh token pair.',
  })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Authentication successful. Returns token pair.' })
  @ApiUnauthorizedResponse({ description: 'Invalid or missing X-Public-Key header, email, or password.' })
  login(@Body() dto: LoginDto, @CurrentProject() project: Project) {
    return this.authService.login(dto, project);
  }

  @Post('refresh')
  @Throttle({ global: { ttl: 60000, limit: 10 } })
  @ApiSecurity('X-Public-Key')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh access token',
    description:
      'Issues a new access token using the refresh token. The refresh token stays valid until it expires.',
  })
  @ApiOkResponse({ type: RefreshResponseDto, description: 'New access token issued.' })
  @ApiUnauthorizedResponse({ description: 'Invalid or missing X-Public-Key header or refresh token.' })
  refresh(@Body() dto: RefreshDto, @CurrentProject() project: Project) {
    return this.authService.refresh(dto, project);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiSecurity('X-Public-Key')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get current user',
    description:
      'Returns the profile of the authenticated user. Requires X-Public-Key header and a valid Bearer access token.',
  })
  @ApiOkResponse({ type: User, description: 'Currently authenticated user.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid X-Public-Key header or access token.' })
  me(@CurrentUser() user: User) {
    return user;
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiSecurity('X-Public-Key')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Logout',
    description:
      'Invalidates the current session. Requires X-Public-Key header and a valid Bearer access token.',
  })
  @ApiNoContentResponse({ description: 'Session invalidated successfully.' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid X-Public-Key header or access token.' })
  logout(
    @Request() req: { headers: { authorization: string }; project: Project },
    @CurrentProject() project: Project,
  ) {
    const hash = req.headers.authorization.slice(7);
    return this.authService.logout(hash, project.id);
  }
}
