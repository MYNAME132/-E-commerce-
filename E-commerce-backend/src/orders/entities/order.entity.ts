import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Project } from '../../projects/entities/project.entity';
import { User } from '../../users/entities/user.entity';
import { OrderItem } from './order-item.entity';

export enum OrderStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
}

const decimalTransformer = {
  to: (value: number) => value,
  from: (value: string) => parseFloat(value),
};

@Entity('orders')
@Index('idx_orders_project_user_created', ['projectId', 'userId', 'createdAt'], {
  where: 'deleted_at IS NULL',
})
@Index('idx_orders_project_created', ['projectId', 'createdAt'], {
  where: 'deleted_at IS NULL',
})
export class Order extends BaseEntity {
  @ApiProperty({
    description: 'ID of the user who placed the order',
    format: 'uuid',
    example: 'a3bb189e-8bf9-3888-9912-ace4e6543002',
  })
  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiProperty({
    description: 'ID of the project (tenant) this order belongs to',
    format: 'uuid',
    example: 'c67fba34-a862-46b2-9da3-13e34178d7b1',
  })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, { nullable: false })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ApiProperty({
    description: 'Current fulfillment status of the order',
    enum: OrderStatus,
    example: OrderStatus.PENDING,
  })
  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @ApiProperty({ description: 'Sum of (unit_price × quantity) for all items', example: 149.97 })
  @Column({ name: 'total_price', type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  totalPrice: number;

  @ApiProperty({ type: () => [OrderItem], description: 'Line items included in this order' })
  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: OrderItem[];
}
