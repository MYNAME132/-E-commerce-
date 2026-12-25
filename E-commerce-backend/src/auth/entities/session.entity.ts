import {
  Entity,
  Column,
  Index,
  ManyToOne,
  JoinColumn,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { User } from '../../users/entities/user.entity';
import { Project } from '../../projects/entities/project.entity';

@Entity('sessions')
export class Session {
  @ApiProperty({ format: 'uuid', example: 'c2dd299f-9cf0-4aa9-8812-bdf5f7654001' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ApiProperty({ nullable: true, example: null })
  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @ApiProperty({
    description: 'SHA256 of the access JWT signature (64-char hex). Client sends this as Bearer token.',
    example: 'ff920660f172c0acc9674a43574d1cbad083a3647aecacafb02981361145a809',
  })
  @Column({ type: 'varchar', length: 64, unique: true })
  hash: string;

  @ApiProperty({
    description: 'Signature segment of the refresh JWT. Used to locate/validate/revoke the refresh token.',
    example: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
  })
  @Column({ name: 'refresh_signature', type: 'varchar', length: 128 })
  @Index()
  refreshSignature: string;

  @ApiProperty({ description: 'Raw access JWT stored server-side — never exposed to the client.' })
  @Column({ type: 'text' })
  token: string;

  @ApiProperty({ description: 'Expiry timestamp for the access token (hash)', example: '2026-12-24T10:15:00.000Z' })
  @Column({ name: 'hash_expires_at', type: 'timestamp' })
  hashExpiresAt: Date;

  @ApiProperty({ description: 'Expiry timestamp for the refresh token', example: '2026-12-31T10:00:00.000Z' })
  @Column({ name: 'expires_at', type: 'timestamp' })
  expiresAt: Date;

  @ApiProperty({ format: 'uuid' })
  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiProperty({ format: 'uuid' })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, { nullable: false })
  @JoinColumn({ name: 'project_id' })
  project: Project;
}
