import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
  ApiForbiddenResponse,
  ApiNoContentResponse,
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
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PaginatedProductsDto } from './dto/paginated-products-response.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CurrentProject } from '../common/decorators/current-project.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { Product } from './entities/product.entity';
import { Project } from '../projects/entities/project.entity';
import { PaginationDto } from '../common/dto/pagination.dto';
import { ListProductsDto } from './dto/list-products.dto';

@ApiTags('products')
@ApiSecurity('X-Public-Key')
@ApiUnauthorizedResponse({ description: 'Missing or invalid X-Public-Key header.' })
@ApiExtraModels(Product, PaginatedProductsDto)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'List products',
    description: 'Returns a paginated list of all active products in the current project. Pass `q` to search by name and description using full-text search. No authentication required.',
  })
  @ApiOkResponse({ type: PaginatedProductsDto, description: 'Paginated product list.' })
  findAll(
    @CurrentProject() project: Project,
    @Query() query: ListProductsDto,
  ) {
    return this.productsService.findAll(project.id, query, query.q, query.sort, query.categoryId);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'List my products',
    description: 'Returns a paginated list of products created by the authenticated user.',
  })
  @ApiOkResponse({ type: PaginatedProductsDto, description: 'Paginated list of the user\'s own products.' })
  findMy(
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
    @Query() pagination: PaginationDto,
  ) {
    return this.productsService.findByUser(user.id, project.id, pagination);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get product by ID',
    description: 'Returns a single product by UUID. No authentication required.',
  })
  @ApiParam({ name: 'id', description: 'Product UUID', format: 'uuid' })
  @ApiOkResponse({ type: Product, description: 'The requested product.' })
  @ApiNotFoundResponse({ description: 'Product not found in this project.' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentProject() project: Project,
  ) {
    return this.productsService.findById(id, project.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create product',
    description: 'Creates a new product in the current project. Requires authentication.',
  })
  @ApiCreatedResponse({ type: Product, description: 'Product created successfully.' })
  create(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    return this.productsService.create(dto, project.id, user.id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update product',
    description: 'Updates one or more fields of a product. Only the creator or an admin can update it.',
  })
  @ApiParam({ name: 'id', description: 'Product UUID', format: 'uuid' })
  @ApiOkResponse({ type: Product, description: 'The updated product.' })
  @ApiNotFoundResponse({ description: 'Product not found in this project.' })
  @ApiForbiddenResponse({ description: 'Only the product creator or an admin can update it.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    return this.productsService.update(id, project.id, dto, user.id, user.role === UserRole.ADMIN);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete product',
    description: 'Soft-deletes a product. Only the creator or an admin can delete it.',
  })
  @ApiParam({ name: 'id', description: 'Product UUID', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Product deleted successfully.' })
  @ApiNotFoundResponse({ description: 'Product not found in this project.' })
  @ApiForbiddenResponse({ description: 'Only the product creator or an admin can delete it.' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @CurrentProject() project: Project,
  ) {
    return this.productsService.remove(id, project.id, user.id, user.role === UserRole.ADMIN);
  }
}
