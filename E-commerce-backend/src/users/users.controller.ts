import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CurrentProject } from '../common/decorators/current-project.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { User, UserRole } from './entities/user.entity';
import { Project } from '../projects/entities/project.entity';

@ApiTags('users')
@ApiSecurity('X-Public-Key')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token or X-Public-Key header.' })
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List all users',
    description: 'Returns all users registered in the current project. Admin only.',
  })
  @ApiOkResponse({ type: [User], description: 'Array of all users in the project.' })
  @ApiForbiddenResponse({ description: 'Requires admin role.' })
  findAll(@CurrentProject() project: Project) {
    return this.usersService.findAll(project.id);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create user',
    description: 'Creates a new user in the current project with the specified role. Admin only.',
  })
  @ApiCreatedResponse({ type: User, description: 'User created successfully.' })
  @ApiForbiddenResponse({ description: 'Requires admin role.' })
  create(@Body() dto: CreateUserDto, @CurrentProject() project: Project) {
    return this.usersService.create(dto, project.id);
  }

  @Get('me')
  @ApiOperation({
    summary: 'Get own profile',
    description: 'Returns the profile of the currently authenticated user.',
  })
  @ApiOkResponse({ type: User, description: 'The authenticated user.' })
  getMe(@CurrentUser() user: User, @CurrentProject() project: Project) {
    return this.usersService.findById(user.id, project.id);
  }

  @Patch('me')
  @ApiOperation({
    summary: 'Update own profile',
    description: 'Updates the display name of the currently authenticated user.',
  })
  @ApiOkResponse({ type: User, description: 'The updated user.' })
  updateMe(
    @CurrentUser() user: User,
    @Body() dto: UpdateMeDto,
    @CurrentProject() project: Project,
  ) {
    return this.usersService.update(user.id, project.id, dto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get user by ID',
    description: 'Fetches a single user by their UUID. Must belong to the current project.',
  })
  @ApiParam({ name: 'id', description: 'User UUID', format: 'uuid' })
  @ApiOkResponse({ type: User, description: 'The requested user.' })
  @ApiNotFoundResponse({ description: 'User not found in this project.' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentProject() project: Project,
  ) {
    return this.usersService.findById(id, project.id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update user',
    description: 'Updates display name and/or role of any user in the project. Admin only.',
  })
  @ApiParam({ name: 'id', description: 'User UUID', format: 'uuid' })
  @ApiOkResponse({ type: User, description: 'The updated user.' })
  @ApiNotFoundResponse({ description: 'User not found in this project.' })
  @ApiForbiddenResponse({ description: 'Requires admin role.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentProject() project: Project,
  ) {
    return this.usersService.update(id, project.id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete user',
    description: 'Soft-deletes a user. Admin only.',
  })
  @ApiParam({ name: 'id', description: 'User UUID', format: 'uuid' })
  @ApiNoContentResponse({ description: 'User deleted successfully.' })
  @ApiNotFoundResponse({ description: 'User not found in this project.' })
  @ApiForbiddenResponse({ description: 'Requires admin role.' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentProject() project: Project,
  ) {
    return this.usersService.remove(id, project.id);
  }
}
