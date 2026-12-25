import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { PaginationDto } from '../common/dto/pagination.dto';
import { buildPage, getSkip } from '../common/utils/paginate';
import { PaymentTransaction } from './entities/payment-transaction.entity';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(PaymentTransaction)
    private readonly transactionRepo: Repository<PaymentTransaction>,
  ) {}

  async findAll(userId: string, projectId: string, pagination: PaginationDto) {
    const [items, total] = await this.transactionRepo.findAndCount({
      where: { userId, projectId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
      skip: getSkip(pagination),
      take: pagination.limit,
    });

    return buildPage(items, total, pagination);
  }

  async findAllForAdmin(projectId: string, pagination: PaginationDto) {
    const [items, total] = await this.transactionRepo.findAndCount({
      where: { projectId, deletedAt: IsNull() },
      relations: ['user'],
      order: { createdAt: 'DESC' },
      skip: getSkip(pagination),
      take: pagination.limit,
    });

    return buildPage(items, total, pagination);
  }

  async findById(id: string, userId: string, projectId: string): Promise<PaymentTransaction> {
    const tx = await this.transactionRepo.findOne({
      where: { id, userId, projectId, deletedAt: IsNull() },
    });

    if (!tx) {
      throw new NotFoundException('Payment not found');
    }

    return tx;
  }
}
