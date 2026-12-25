import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { PaymentTransaction } from './payment-transaction.entity';

export enum OutboxEventStatus {
  PENDING = 'outbox_pending',
  IN_PROGRESS = 'outbox_in_progress',
  PROCESSED = 'outbox_processed',
  FAILED = 'outbox_failed',
}

export interface OutboxPayload {
  transactionId: string;
  orderId: string;
  amount: number;
  userId: string;
  projectId: string;
}

@Entity('payment_outbox_events')
@Index('idx_payment_outbox_status_created', ['status', 'createdAt'])
@Index('idx_payment_outbox_transaction', ['paymentTransactionId'])
export class PaymentOutboxEvent extends BaseEntity {
  @ApiProperty({ description: 'ID of the linked payment transaction', format: 'uuid' })
  @Column({ name: 'payment_transaction_id', unique: true })
  paymentTransactionId: string;

  @OneToOne(() => PaymentTransaction, { nullable: false })
  @JoinColumn({ name: 'payment_transaction_id' })
  paymentTransaction: PaymentTransaction;

  @ApiProperty({ description: 'ID of the project (tenant)', format: 'uuid' })
  @Column({ name: 'project_id' })
  projectId: string;

  @ApiProperty({ enum: OutboxEventStatus })
  @Column({ type: 'enum', enum: OutboxEventStatus, default: OutboxEventStatus.PENDING })
  status: OutboxEventStatus;

  @ApiProperty({ description: 'Snapshot of data needed by the processor worker' })
  @Column({ type: 'jsonb' })
  payload: OutboxPayload;

  @ApiProperty({ description: 'Number of processing attempts so far', example: 0 })
  @Column({ type: 'int', default: 0 })
  attempts: number;

  @ApiProperty({ description: 'Timestamp of the last processing attempt', nullable: true })
  @Column({ name: 'last_attempted_at', type: 'timestamp', nullable: true })
  lastAttemptedAt: Date | null;

  @ApiProperty({ description: 'Locked until this time — prevents concurrent processing', nullable: true })
  @Column({ name: 'locked_until', type: 'timestamp', nullable: true })
  lockedUntil: Date | null;
}
