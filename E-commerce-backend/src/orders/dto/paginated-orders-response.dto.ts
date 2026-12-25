import { createPaginatedDto } from '../../common/dto/paginated-response.dto';
import { Order } from '../entities/order.entity';

export class PaginatedOrdersDto extends createPaginatedDto(Order) {}
