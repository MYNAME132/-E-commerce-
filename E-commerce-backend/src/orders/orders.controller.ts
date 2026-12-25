import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiExtraModels,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { PaginatedOrdersDto } from './dto/paginated-orders-response.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CurrentProject } from '../common/decorators/current-project.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { Order } from './entities/order.entity';
import { Project } from '../projects/entities/project.entity';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('orders')
@ApiSecurity('X-Public-Key')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token or X-Public-Key header.' })
@ApiExtraModels(Order, PaginatedOrdersDto)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create order',
    description: 'Places a new order for the authenticated user. Stock is decremented atomically for each item. Fails if any product has insufficient stock.',
  })
  @ApiCreatedResponse({ type: Order, description: 'Order created with line items and updated stock.' })
  @ApiBadRequestResponse({ description: 'Insufficient stock for one or more products.' })
  @ApiNotFoundResponse({ description: 'One or more product IDs not found in this project.' })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    return this.ordersService.create(dto, user.id, project.id);
  }

  @Get()
  @ApiOperation({
    summary: 'List orders',
    description: 'Returns a paginated list of orders. Regular users see only their own orders; admins see all orders in the project.',
  })
  @ApiOkResponse({ type: PaginatedOrdersDto, description: 'Paginated order list.' })
  findAll(
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
    @Query() pagination: PaginationDto,
  ) {
    if (user.role === UserRole.ADMIN) {
      return this.ordersService.findAllForAdmin(project.id, pagination);
    }

    return this.ordersService.findAll(user.id, project.id, pagination);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get order by ID',
    description: 'Returns a single order with its line items. Users can only fetch their own orders.',
  })
  @ApiParam({ name: 'id', description: 'Order UUID', format: 'uuid' })
  @ApiOkResponse({ type: Order, description: 'The requested order with items.' })
  @ApiNotFoundResponse({ description: 'Order not found or does not belong to the current user.' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    return this.ordersService.findById(id, user.id, project.id);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update order status',
    description: 'Changes the fulfillment status of an order. Admin only.',
  })
  @ApiParam({ name: 'id', description: 'Order UUID', format: 'uuid' })
  @ApiOkResponse({ type: Order, description: 'Order with updated status.' })
  @ApiNotFoundResponse({ description: 'Order not found in this project.' })
  @ApiForbiddenResponse({ description: 'Requires admin role.' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentProject() project: Project,
  ) {
    return this.ordersService.updateStatus(id, project.id, dto.status);
  }
}
