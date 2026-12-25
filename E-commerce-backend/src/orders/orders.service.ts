import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, DataSource } from 'typeorm';
import { Order, OrderStatus } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { Product } from '../products/entities/product.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { buildPage, getSkip } from '../common/utils/paginate';
import { OutboxEventStatus, PaymentOutboxEvent } from '../payments/entities/payment-outbox-event.entity';
import { PaymentStatus, PaymentTransaction } from '../payments/entities/payment-transaction.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateOrderDto, userId: string, projectId: string): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      let totalPrice = 0;
      const itemsData: Array<{ productId: string; quantity: number; unitPrice: number }> = [];

      for (const item of dto.items) {
        const product = await manager.findOne(Product, {
          where: { id: item.productId, projectId, deletedAt: IsNull() },
          lock: { mode: 'pessimistic_write' },
        });

        if (!product) {
          throw new NotFoundException(`Product ${item.productId} not found`);
        }

        if (product.createdBy === userId) {
          throw new BadRequestException(
            `You cannot order your own product "${product.name}"`,
          );
        }

        if (product.stock < item.quantity) {
          throw new BadRequestException(
            `Insufficient stock for product "${product.name}". Available: ${product.stock}`,
          );
        }

        product.stock -= item.quantity;
        await manager.save(product);

        totalPrice += Number(product.price) * item.quantity;
        itemsData.push({ productId: product.id, quantity: item.quantity, unitPrice: Number(product.price) });
      }

      const order = manager.create(Order, {
        userId,
        projectId,
        totalPrice,
        status: OrderStatus.PENDING,
      });

      await manager.save(order);

      for (const item of itemsData) {
        const orderItem = manager.create(OrderItem, {
          orderId: order.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        });

        await manager.save(orderItem);
      }

      const paymentTx = manager.create(PaymentTransaction, {
        orderId: order.id,
        userId,
        projectId,
        amount: totalPrice,
        status: PaymentStatus.PENDING,
      });

      await manager.save(paymentTx);

      const outbox = manager.create(PaymentOutboxEvent, {
        paymentTransactionId: paymentTx.id,
        projectId,
        status: OutboxEventStatus.PENDING,
        payload: {
          transactionId: paymentTx.id,
          orderId: order.id,
          amount: totalPrice,
          userId,
          projectId,
        },
        attempts: 0,
      });

      await manager.save(outbox);

      return manager.findOne(Order, {
        where: { id: order.id },
        relations: ['items', 'items.product'],
      }) as Promise<Order>;
    });
  }

  async findAll(userId: string, projectId: string, pagination: PaginationDto) {
    const [items, total] = await this.orderRepository.findAndCount({
      where: { userId, projectId, deletedAt: IsNull() },
      relations: ['items', 'items.product'],
      order: { createdAt: 'DESC' },
      skip: getSkip(pagination),
      take: pagination.limit,
    });

    return buildPage(items, total, pagination);
  }

  async findAllForAdmin(projectId: string, pagination: PaginationDto) {
    const [items, total] = await this.orderRepository.findAndCount({
      where: { projectId, deletedAt: IsNull() },
      relations: ['items', 'items.product', 'user'],
      order: { createdAt: 'DESC' },
      skip: getSkip(pagination),
      take: pagination.limit,
    });

    return buildPage(items, total, pagination);
  }

  async findById(id: string, userId: string, projectId: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id, userId, projectId, deletedAt: IsNull() },
      relations: ['items', 'items.product'],
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateStatus(id: string, projectId: string, status: OrderStatus): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id, projectId, deletedAt: IsNull() },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    order.status = status;
    return this.orderRepository.save(order);
  }
}
