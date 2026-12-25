import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MockProcessorController } from './internal/mock-processor.controller';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { OutboxProcessorService } from './services/outbox-processor.service';
import { PaymentOutboxEvent } from './entities/payment-outbox-event.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentTransaction, PaymentOutboxEvent]),
  ],
  controllers: [PaymentsController, MockProcessorController],
  providers: [PaymentsService, OutboxProcessorService],
})
export class PaymentsModule {}
