import { createPaginatedDto } from '../../common/dto/paginated-response.dto';
import { Product } from '../entities/product.entity';

export class PaginatedProductsDto extends createPaginatedDto(Product) {}
