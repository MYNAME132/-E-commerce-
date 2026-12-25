import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, ManyToMany, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Project } from '../../projects/entities/project.entity';
import { User } from '../../users/entities/user.entity';
import { Media } from '../../media/entities/media.entity';
import { Category } from '../../categories/entities/category.entity';

const decimalTransformer = {
  to: (value: number) => value,
  from: (value: string) => parseFloat(value),
};

@Entity('products')
@Index('idx_products_project_creator', ['projectId', 'createdBy'], {
  where: 'deleted_at IS NULL',
})
export class Product extends BaseEntity {
  @ApiProperty({ description: 'Product name', example: 'Widget Pro' })
  @Column({ type: 'varchar', length: 255 })
  name: string;

  @ApiPropertyOptional({ description: 'Detailed product description', example: 'A premium-grade widget with extended warranty.' })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({ description: 'Unit price in the store currency', example: 49.99 })
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  price: number;

  @ApiProperty({ description: 'Available quantity in inventory', example: 100 })
  @Column({ type: 'int', default: 0 })
  stock: number;

  @ApiProperty({
    description: 'ID of the project (tenant) this product belongs to',
    format: 'uuid',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, { nullable: false })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ApiPropertyOptional({
    description: 'ID of the user who created this product',
    format: 'uuid',
    nullable: true,
  })
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by' })
  creator: User;

  @ApiProperty({ description: 'Total number of times this product detail page has been viewed', example: 42 })
  @Column({ name: 'view_count', type: 'int', default: 0 })
  viewCount: number;

  @ApiProperty({
    description: 'Admin-set relevance score (0–100). Higher values surface the product more prominently in relevance-sorted listings.',
    minimum: 0,
    maximum: 100,
    example: 75,
  })
  @Column({ name: 'relevance_score', type: 'int', default: 0 })
  relevanceScore: number;

  @ApiPropertyOptional({ type: () => [Media], description: 'Media files attached to this product' })
  @OneToMany(() => Media, (m) => m.product)
  media: Media[];

  @ApiPropertyOptional({ type: () => [Category], description: 'Categories this product belongs to' })
  @ManyToMany(() => Category, (category) => category.products)
  categories: Category[];
}
