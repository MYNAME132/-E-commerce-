import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Media } from './entities/media.entity';
import { Product } from '../products/entities/product.entity';
import { User } from '../users/entities/user.entity';
import { MediaService } from './media.service';
import { MediaController } from './media.controller';
import { MinioService } from './minio.service';

@Module({
  imports: [TypeOrmModule.forFeature([Media, Product, User])],
  providers: [MediaService, MinioService],
  controllers: [MediaController],
  exports: [MediaService],
})
export class MediaModule {}
