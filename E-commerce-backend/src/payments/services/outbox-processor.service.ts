import axios from 'axios';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, LessThan, Repository } from 'typeorm';
import { Order, OrderStatus } from '../../orders/entities/order.entity';
import { OrderItem } from '../../orders/entities/order-item.entity';
import { Product } from '../../products/entities/product.entity';
import {
  OutboxEventStatus,
  PaymentOutboxEvent,
} from '../entities/payment-outbox-event.entity';
import { PaymentStatus, PaymentTransaction } from '../entities/payment-transaction.entity';

interface ProcessorResponse {
  success: boolean;
  reference: string;
}

@Injectable()
export class OutboxProcessorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxProcessorService.name);
  private isRunning = false;
  private intervalHandle: NodeJS.Timeout;

  constructor(
    @InjectRepository(PaymentOutboxEvent)
    private readonly outboxRepo: Repository<PaymentOutboxEvent>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    this.intervalHandle = setInterval(() => this.processPendingEvents(), 5_000);
  }

  onModuleDestroy(): void {
    clearInterval(this.intervalHandle);
  }

  private async processPendingEvents(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;

    try {
      await this.resetStaleLocks();

      const events = await this.outboxRepo.find({
        where: { status: OutboxEventStatus.PENDING },
        order: { createdAt: 'ASC' },
        take: 10,
      });

      for (const event of events) {
        await this.processEvent(event.id);
      }
    } catch (err) {
      this.logger.error(`Outbox poll error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      this.isRunning = false;
    }
  }

  private async resetStaleLocks(): Promise<void> {
    await this.outboxRepo.update(
      {
        status: OutboxEventStatus.IN_PROGRESS,
        lockedUntil: LessThan(new Date()),
      },
      { status: OutboxEventStatus.PENDING, lockedUntil: null },
    );
  }

  private async processEvent(eventId: string): Promise<void> {
    const acquired = await this.acquireEvent(eventId);

    if (!acquired) {
      return;
    }

    const baseUrl = this.configService.get<string>('appBaseUrl');

    try {
      const { data } = await axios.post<ProcessorResponse>(
        `${baseUrl}/internal/mock-processor/charge`,
        {
          transactionId: acquired.payload.transactionId,
          amount: acquired.payload.amount,
          orderId: acquired.payload.orderId,
        },
      );

      await this.dataSource.transaction(async (manager) => {
        await manager.update(PaymentTransaction, acquired.payload.transactionId, {
          status: PaymentStatus.COMPLETED,
          processorReference: data.reference,
        });
        await manager.update(PaymentOutboxEvent, eventId, {
          status: OutboxEventStatus.PROCESSED,
          lockedUntil: null,
        });
        await manager.update(Order, acquired.payload.orderId, {
          status: OrderStatus.CONFIRMED,
        });
      });

      this.logger.log(`Payment ${acquired.payload.transactionId} completed — ref: ${data.reference}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Payment ${acquired.payload.transactionId} failed: ${message}`);

      await this.dataSource.transaction(async (manager) => {
        await manager.update(PaymentTransaction, acquired.payload.transactionId, {
          status: PaymentStatus.FAILED,
          failureReason: message,
        });
        await manager.update(PaymentOutboxEvent, eventId, {
          status: OutboxEventStatus.FAILED,
          lockedUntil: null,
        });
        await manager.update(Order, acquired.payload.orderId, {
          status: OrderStatus.CANCELLED,
        });
        await this.restoreStock(manager, acquired.payload.orderId);
      });
    }
  }

  private async restoreStock(manager: EntityManager, orderId: string): Promise<void> {
    const items = await manager.find(OrderItem, { where: { orderId } });

    for (const item of items) {
      await manager.increment(Product, { id: item.productId }, 'stock', item.quantity);
    }
  }

  private async acquireEvent(eventId: string): Promise<PaymentOutboxEvent | null> {
    return this.dataSource.transaction(async (manager) => {
      const event = await manager.findOne(PaymentOutboxEvent, {
        where: { id: eventId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!event || event.status !== OutboxEventStatus.PENDING) {
        return null;
      }

      event.status = OutboxEventStatus.IN_PROGRESS;
      event.attempts += 1;
      event.lastAttemptedAt = new Date();
      event.lockedUntil = new Date(Date.now() + 30_000);

      await manager.save(event);
      return event;
    });
  }
}
