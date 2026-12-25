import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentProject } from '../common/decorators/current-project.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Project } from '../projects/entities/project.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { PaginatedPaymentsDto } from './dto/paginated-payments-response.dto';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@ApiSecurity('X-Public-Key')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token or X-Public-Key header.' })
@ApiExtraModels(PaymentTransaction, PaginatedPaymentsDto)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @ApiOperation({
    summary: 'List payment transactions',
    description: 'Regular users see their own transactions; admins see all transactions for the project.',
  })
  @ApiOkResponse({ type: PaginatedPaymentsDto })
  findAll(
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
    @Query() pagination: PaginationDto,
  ) {
    if (user.role === UserRole.ADMIN) {
      return this.paymentsService.findAllForAdmin(project.id, pagination);
    }

    return this.paymentsService.findAll(user.id, project.id, pagination);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment transaction by ID' })
  @ApiOkResponse({ type: PaymentTransaction })
  @ApiNotFoundResponse({ description: 'Payment not found.' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    return this.paymentsService.findById(id, user.id, project.id);
  }
}
