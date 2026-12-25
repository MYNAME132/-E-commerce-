import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Project } from '../../projects/entities/project.entity';
import { Media } from '../../media/entities/media.entity';

export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
}

@Entity('users')
@Index('uq_users_project_email', ['projectId', 'email'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
export class User extends BaseEntity {
  @ApiProperty({ description: 'User email address. Unique within a project.', example: 'user@example.com' })
  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'text', nullable: true, select: false })
  password: string | null;

  @ApiPropertyOptional({ description: 'Display name', example: 'Jane Doe' })
  @Column({ type: 'varchar', length: 100, nullable: true })
  name: string | null;

  @ApiProperty({
    description: 'Role within this project. Admins can manage products, orders, and users.',
    enum: UserRole,
    example: UserRole.USER,
  })
  @Column({ type: 'enum', enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @ApiProperty({
    description: 'ID of the project (tenant) this user belongs to',
    format: 'uuid',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, { nullable: false })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ApiPropertyOptional({ type: () => Media, description: 'Profile picture for this user. At most one per user; null if none set.', nullable: true })
  @OneToOne(() => Media, (m) => m.user)
  avatar: Media | null;
}
