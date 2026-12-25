import { CurrentProject } from '@/common/decorators/current-project.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { Project } from '@/projects/entities/project.entity';
import { User, UserRole } from '@/users/entities/user.entity';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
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
import { UploadMediaDto } from './dto/upload-media.dto';
import { Media } from './entities/media.entity';
import { MediaService } from './media.service';

@ApiTags('media')
@ApiSecurity('X-Public-Key')
@ApiUnauthorizedResponse({ description: 'Missing or invalid X-Public-Key header.' })
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Multipart form-data. Field "file" is required. If neither productId nor userId is provided, the upload is automatically associated with the authenticated user.',
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file:      { type: 'string', format: 'binary' },
        productId: { type: 'string', format: 'uuid' },
        userId:    { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiCreatedResponse({ type: Media, description: 'Media record created and file stored in MinIO.' })
  @ApiOperation({
    summary: 'Upload a file',
    description: 'Uploads a file to MinIO and persists a media record. Max 10 MB. Requires authentication.',
  })
  uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadMediaDto,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided — include a "file" field in the multipart body');
    }

    if (!dto.userId && !dto.productId) {
      dto.userId = user.id;
    }

    return this.mediaService.create(file, dto, project.id);
  }

  @Get('product/:productId')
  @ApiOperation({
    summary: 'List media for a product',
    description: 'Returns all active media records for the given product. No JWT required.',
  })
  @ApiParam({ name: 'productId', description: 'Product UUID', format: 'uuid' })
  @ApiOkResponse({ type: [Media], description: 'Array of media records.' })
  findByProduct(
    @Param('productId', ParseUUIDPipe) productId: string,
    @CurrentProject() project: Project,
  ) {
    return this.mediaService.findByProduct(productId, project.id);
  }

  @Get('user/:userId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'List media for a user',
    description: 'Returns all active media records owned by the given user. Requires authentication.',
  })
  @ApiParam({ name: 'userId', description: 'User UUID', format: 'uuid' })
  @ApiOkResponse({ type: [Media], description: 'Array of media records.' })
  findByUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentProject() project: Project,
  ) {
    return this.mediaService.findByUser(userId, project.id);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get one media item',
    description: 'Returns a single media record by UUID. No JWT required.',
  })
  @ApiParam({ name: 'id', description: 'Media UUID', format: 'uuid' })
  @ApiOkResponse({ type: Media, description: 'The requested media item.' })
  @ApiNotFoundResponse({ description: 'Media not found in this project.' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentProject() project: Project,
  ) {
    return this.mediaService.findById(id, project.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete media',
    description: 'Soft-deletes the media record and fires-and-forgets MinIO object deletion. Only the owner or an admin can delete.',
  })
  @ApiParam({ name: 'id', description: 'Media UUID', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Media deleted.' })
  @ApiNotFoundResponse({ description: 'Media not found.' })
  @ApiForbiddenResponse({ description: 'Only the media owner or an admin can delete.' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    return this.mediaService.remove(id, user.id, project.id, user.role === UserRole.ADMIN);
  }
}
