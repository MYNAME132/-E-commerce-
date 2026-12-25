import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Order } from '../../orders/entities/order.entity';
import { Project } from '../../projects/entities/project.entity';
import { User } from '../../users/entities/user.entity';

export enum PaymentStatus {
  PENDING = 'payment_pending',
  COMPLETED = 'payment_completed',
  FAILED = 'payment_failed',
}

const decimalTransformer = {
  to: (value: number) => value,
  from: (value: string) => parseFloat(value),
};

@Entity('payment_transactions')
@Index('idx_payment_transactions_project_order', ['projectId', 'orderId'], {
  where: 'deleted_at IS NULL',
})
@Index('idx_payment_transactions_project_user_created', ['projectId', 'userId', 'createdAt'], {
  where: 'deleted_at IS NULL',
})
export class PaymentTransaction extends BaseEntity {
  @ApiProperty({ description: 'ID of the order being paid', format: 'uuid' })
  @Column({ name: 'order_id' })
  orderId: string;

  @ManyToOne(() => Order, { nullable: false })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @ApiProperty({ description: 'ID of the user who initiated the payment', format: 'uuid' })
  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ApiProperty({ description: 'ID of the project (tenant)', format: 'uuid' })
  @Column({ name: 'project_id' })
  projectId: string;

  @ManyToOne(() => Project, { nullable: false })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ApiProperty({ description: 'Amount charged', example: 149.97 })
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  amount: number;

  @ApiProperty({ enum: PaymentStatus, description: 'Current payment status' })
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @ApiProperty({ description: 'Reference ID returned by the payment processor', nullable: true })
  @Column({ name: 'processor_reference', type: 'varchar', length: 255, nullable: true })
  processorReference: string | null;

  @ApiProperty({ description: 'Reason for failure when status is FAILED', nullable: true })
  @Column({ name: 'failure_reason', type: 'text', nullable: true })
  failureReason: string | null;
}
