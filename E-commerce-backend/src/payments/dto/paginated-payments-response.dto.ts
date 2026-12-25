import { createPaginatedDto } from '../../common/dto/paginated-response.dto';
import { PaymentTransaction } from '../entities/payment-transaction.entity';

export class PaginatedPaymentsDto extends createPaginatedDto(PaymentTransaction) {}
