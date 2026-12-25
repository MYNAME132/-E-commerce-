import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Project } from '../../projects/entities/project.entity';
import { Product } from '../../products/entities/product.entity';

@Entity('categories')
@Index('uq_categories_project_name', ['projectId', 'name'], { unique: true, where: 'deleted_at IS NULL' })
@Index('idx_categories_project', ['projectId'], { where: 'deleted_at IS NULL' })
export class Category extends BaseEntity {
  @ApiProperty({ description: 'Category name', example: 'Electronics' })
  @Column({ type: 'varchar', length: 255 })
  name: string;

  @ApiPropertyOptional({ description: 'Optional category description', example: 'All electronic devices and accessories' })
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ApiProperty({
    description: 'ID of the project (tenant) this category belongs to',
    format: 'uuid',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, { nullable: false })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ApiPropertyOptional({ type: () => [Product], description: 'Products belonging to this category' })
  @ManyToMany(() => Product, (product) => product.categories)
  @JoinTable({
    name: 'product_categories',
    joinColumn: { name: 'category_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'product_id', referencedColumnName: 'id' },
  })
  products: Product[];
}
