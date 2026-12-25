import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import { User } from '../users/entities/user.entity';
import { UploadMediaDto } from './dto/upload-media.dto';
import { Media } from './entities/media.entity';
import { MinioService } from './minio.service';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    @InjectRepository(Media)
    private readonly mediaRepository: Repository<Media>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly minioService: MinioService,
  ) {}

  private async assertParentExists(dto: UploadMediaDto, projectId: string): Promise<void> {
    if (dto.productId) {
      const product = await this.productRepository.findOne({
        where: { id: dto.productId, projectId, deletedAt: IsNull() },
      });

      if (!product) {
        throw new NotFoundException(`Product ${dto.productId} not found`);
      }
    }

    if (dto.userId) {
      const user = await this.userRepository.findOne({
        where: { id: dto.userId, projectId, deletedAt: IsNull() },
      });

      if (!user) {
        throw new NotFoundException(`User ${dto.userId} not found`);
      }
    }
  }

  async create(
    file: Express.Multer.File,
    dto: UploadMediaDto,
    projectId: string,
  ): Promise<Media> {
    await this.assertParentExists(dto, projectId);

    const ext = extname(file.originalname).toLowerCase() || '';
    const key = `${projectId}/${randomUUID()}${ext}`;
    const url = this.minioService.buildPublicUrl(key);

    await this.minioService.upload(key, file.buffer, file.mimetype, file.size);

    let replacedKeys: string[] = [];

    try {
      const media = await this.dataSource.transaction(async (manager) => {
        if (dto.userId) {
          // A user has at most one avatar. Detach + soft-delete any existing one
          // so the one-to-one unique on user_id doesn't collide with the new row.
          const existing = await manager.find(Media, {
            where: { userId: dto.userId, projectId, deletedAt: IsNull() },
          });

          if (existing.length > 0) {
            replacedKeys = existing.map((m) => m.key);

            for (const old of existing) {
              old.userId = null;
            }

            await manager.save(existing);
            await manager.softRemove(existing);
          }
        }

        const entity = manager.create(Media, {
          key,
          url,
          mimeType:     file.mimetype,
          size:         file.size,
          originalName: file.originalname,
          projectId,
          productId:    dto.productId ?? null,
          userId:       dto.userId ?? null,
          displayOrder: dto.displayOrder ?? null,
        });

        return manager.save(entity);
      });

      this.deleteObjectsFromStorage(replacedKeys);
      return media;
    } catch (err) {
      this.minioService.delete(key).catch((minioErr) =>
        this.logger.error(`Compensation delete failed for key "${key}": ${minioErr}`),
      );
      throw new InternalServerErrorException('Failed to save media record');
    }
  }

  async findByProduct(productId: string, projectId: string): Promise<Media[]> {
    return this.mediaRepository.find({
      where: { productId, projectId, deletedAt: IsNull() },
      order: { displayOrder: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'DESC' },
    });
  }

  async findByUser(userId: string, projectId: string): Promise<Media[]> {
    return this.mediaRepository.find({
      where: { userId, projectId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  async findById(id: string, projectId: string): Promise<Media> {
    const media = await this.mediaRepository.findOne({
      where: { id, projectId, deletedAt: IsNull() },
    });

    if (!media) {
      throw new NotFoundException('Media not found');
    }

    return media;
  }

  async remove(id: string, requesterId: string, projectId: string, isAdmin: boolean): Promise<void> {
    const media = await this.findById(id, projectId);

    if (!isAdmin && media.userId !== requesterId) {
      throw new ForbiddenException('You can only delete your own media');
    }

    await this.mediaRepository.softRemove(media);

    this.minioService.delete(media.key).catch((err) =>
      this.logger.error(`MinIO delete failed for key "${media.key}": ${err}`),
    );
  }

  async softDeleteByProduct(productId: string, projectId: string, manager: EntityManager): Promise<Media[]> {
    const records = await manager.find(Media, {
      where: { productId, projectId, deletedAt: IsNull() },
    });

    if (records.length > 0) {
      await manager.softRemove(Media, records);
    }

    return records;
  }

  async softDeleteByUser(userId: string, projectId: string, manager: EntityManager): Promise<Media[]> {
    const records = await manager.find(Media, {
      where: { userId, projectId, deletedAt: IsNull() },
    });

    if (records.length > 0) {
      await manager.softRemove(Media, records);
    }

    return records;
  }

  deleteObjectsFromStorage(keys: string[]): void {
    for (const key of keys) {
      this.minioService.delete(key).catch((err) =>
        this.logger.error(`Post-transaction MinIO delete failed for key "${key}": ${err}`),
      );
    }
  }
}
