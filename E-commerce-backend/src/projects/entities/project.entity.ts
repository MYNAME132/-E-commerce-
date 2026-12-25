import { Entity, Column, BeforeInsert } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { ApiProperty } from '@nestjs/swagger';
import { randomUUID } from 'crypto';

@Entity('projects')
export class Project extends BaseEntity {
  @ApiProperty({ description: 'Human-readable project name', example: 'Default Store' })
  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @ApiProperty({
    description: 'Public API key. Include in every request as the X-Public-Key header.',
    format: 'uuid',
    example: '11111111-1111-1111-1111-111111111111',
  })
  @Column({ name: 'public_key', type: 'uuid', unique: true })
  publicKey!: string;

  @ApiProperty({
    description: 'Private API key for internal service-to-service communication.',
    format: 'uuid',
    example: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
  })
  @Column({ name: 'private_key', type: 'uuid', unique: true })
  privateKey!: string;

  @BeforeInsert()
  generateKeys() {
    if (!this.publicKey) {
      this.publicKey = randomUUID();
    }

    if (!this.privateKey) {
      this.privateKey = randomUUID();
    }
  }
}
