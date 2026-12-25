import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import { BaseEntity } from '@/common/entities/base.entity';
import { Project } from '@/projects/entities/project.entity';
import { Product } from '@/products/entities/product.entity';
import { User } from '@/users/entities/user.entity';

@Entity('media')
@Index('idx_media_project_product', ['projectId', 'productId'], {
  where: 'deleted_at IS NULL',
})
@Index('idx_media_project_user', ['projectId', 'userId'], {
  where: 'deleted_at IS NULL',
})
export class Media extends BaseEntity {
  @ApiProperty({ description: 'MinIO object key (e.g. projectId/uuid.jpg)', example: 'abc123/550e8400-e29b-41d4-a716-446655440000.jpg' })
  @Column({ type: 'varchar', length: 1024 })
  key: string;

  @ApiProperty({ description: 'Full public URL stored at upload time', example: 'http://localhost:9000/media/abc123/uuid.jpg' })
  @Column({ type: 'text' })
  url: string;

  @ApiProperty({ description: 'MIME type of the uploaded file', example: 'image/jpeg' })
  @Column({ name: 'mime_type', type: 'varchar', length: 255 })
  mimeType: string;

  @ApiProperty({ description: 'File size in bytes', example: 204800 })
  @Column({ type: 'int' })
  size: number;

  @ApiProperty({ description: 'Original filename as uploaded by the client', example: 'product-photo.jpg' })
  @Column({ name: 'original_name', type: 'varchar', length: 255 })
  originalName: string;

  @ApiProperty({ description: 'Tenant project ID', format: 'uuid', example: 'c67fba34-a862-46b2-9da3-13e34178d7b1' })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, { nullable: false })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ApiPropertyOptional({
    description: 'Product this media belongs to, or null if associated with a user',
    format: 'uuid',
    nullable: true,
    example: 'ba5c2ce9-a002-4ff7-b376-f6dfde86b0ce',
  })
  @Column({ name: 'product_id', type: 'uuid', nullable: true })
  productId: string | null;

  @ManyToOne(() => Product, (p) => p.media, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'product_id' })
  product: Product | null;

  @ApiPropertyOptional({
    description: 'Display order within a product\'s media gallery. Lower numbers appear first. Null means unordered (sorted last). Ignored for user avatars.',
    example: 1,
    nullable: true,
  })
  @Column({ name: 'display_order', type: 'int', nullable: true, default: null })
  displayOrder: number | null;

  @ApiPropertyOptional({
    description: 'User this media belongs to (e.g. avatar), or null if associated with a product',
    format: 'uuid',
    nullable: true,
    example: 'a3bb189e-8bf9-3888-9912-ace4e6543002',
  })
  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @OneToOne(() => User, (u) => u.avatar, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user: User | null;
}
