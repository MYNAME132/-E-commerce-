import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In, DataSource, FindOptionsOrder } from 'typeorm';
import { Product } from './entities/product.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { buildPage, getSkip } from '../common/utils/paginate';
import { ProductSort } from './dto/list-products.dto';
import { MediaService } from '../media/media.service';
import { CategoriesService } from '../categories/categories.service';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly dataSource: DataSource,
    private readonly mediaService: MediaService,
    private readonly categoriesService: CategoriesService,
  ) {}

  async findAll(projectId: string, pagination: PaginationDto, q?: string, sort?: ProductSort, categoryId?: string) {
    const { limit } = pagination;
    const skip = getSkip(pagination);

    if (q) {
      return this.searchByQuery(projectId, pagination, q, sort, categoryId);
    }

    const order = this.buildOrderClause(sort);

    let total: number;
    let paged: Product[];

    if (categoryId) {
      const qb = this.productRepository
        .createQueryBuilder('product')
        .select('product.id')
        .where('product.projectId = :projectId', { projectId })
        .andWhere('product.deletedAt IS NULL')
        .innerJoin('product.categories', 'category', 'category.id = :categoryId AND category.deletedAt IS NULL', { categoryId });

      if (sort === ProductSort.POPULARITY) {
        qb.orderBy('product.viewCount', 'DESC').addOrderBy('product.createdAt', 'DESC');
      } else if (sort === ProductSort.RELEVANCE) {
        qb.orderBy('product.relevanceScore', 'DESC').addOrderBy('product.createdAt', 'DESC');
      } else {
        qb.orderBy('product.createdAt', 'DESC');
      }

      total = await qb.getCount();
      paged = total > 0 ? await qb.offset(skip).limit(limit).getMany() : [];
    } else {
      [paged, total] = await this.productRepository.findAndCount({
        where: { projectId, deletedAt: IsNull() },
        order,
        select: { id: true },
        skip,
        take: limit,
      });
    }

    const items = paged.length > 0
      ? await this.productRepository.find({
          where: { id: In(paged.map((p) => p.id)) },
          relations: { media: true, categories: true },
          order: {
            ...order,
            media: { displayOrder: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'DESC' },
          },
        })
      : [];

    return buildPage(items, total, pagination);
  }

  private buildOrderClause(sort?: ProductSort): FindOptionsOrder<Product> {
    if (sort === ProductSort.POPULARITY) {
      return { viewCount: 'DESC', createdAt: 'DESC' };
    }
    if (sort === ProductSort.RELEVANCE) {
      return { relevanceScore: 'DESC', createdAt: 'DESC' };
    }
    if (sort === ProductSort.CREATED) {
      return { createdAt: 'DESC' };
    }
    return { createdAt: 'DESC' };
  }

  private async searchByQuery(
    projectId: string,
    pagination: PaginationDto,
    q: string,
    sort?: ProductSort,
    categoryId?: string,
  ) {
    const skip = getSkip(pagination);
    const limit = pagination.limit;
    const vec = `to_tsvector('english', coalesce(product.name, '') || ' ' || coalesce(product.description, ''))`;
    const tsq = `websearch_to_tsquery('english', :q)`;
    const params = { projectId, q, ...(categoryId ? { categoryId } : {}) };

    const countQb = this.productRepository
      .createQueryBuilder('product')
      .where('product.projectId = :projectId')
      .andWhere(`${vec} @@ ${tsq}`)
      .setParameters(params);

    if (categoryId) {
      countQb.innerJoin('product.categories', 'category', 'category.id = :categoryId AND category.deletedAt IS NULL');
    }

    const total = await countQb.getCount();

    if (total === 0) {
      return buildPage<Product>([], 0, pagination);
    }

    const qb = this.productRepository
      .createQueryBuilder('product')
      .select('product.id')
      .where('product.projectId = :projectId')
      .andWhere(`${vec} @@ ${tsq}`)
      .setParameters(params);

    if (categoryId) {
      qb.innerJoin('product.categories', 'category', 'category.id = :categoryId AND category.deletedAt IS NULL');
    }

    if (sort === ProductSort.POPULARITY) {
      qb.orderBy('product.viewCount', 'DESC').addOrderBy('product.createdAt', 'DESC');
    } else if (sort === ProductSort.RELEVANCE) {
      qb.orderBy('product.relevanceScore', 'DESC').addOrderBy('product.createdAt', 'DESC');
    } else if (sort === ProductSort.CREATED) {
      qb.orderBy('product.createdAt', 'DESC');
    } else {
      qb.orderBy(`ts_rank(${vec}, ${tsq})`, 'DESC');
    }

    const paged = await qb.skip(skip).take(limit).getMany();

    const ids = paged.map((p) => p.id);
    const items = await this.productRepository.find({
      where: { id: In(ids) },
      relations: { media: true, categories: true },
      order: {
        media: { displayOrder: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'DESC' },
      },
    });

    const rankMap = new Map(ids.map((id, i) => [id, i]));
    items.sort((a, b) => (rankMap.get(a.id) ?? 0) - (rankMap.get(b.id) ?? 0));

    return buildPage(items, total, pagination);
  }

  async findByUser(userId: string, projectId: string, pagination: PaginationDto) {
    const [paged, total] = await this.productRepository.findAndCount({
      where: { createdBy: userId, projectId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
      select: { id: true },
      skip: getSkip(pagination),
      take: pagination.limit,
    });

    const items = paged.length > 0
      ? await this.productRepository.find({
          where: { id: In(paged.map((p) => p.id)) },
          relations: { media: true, categories: true },
          order: {
            createdAt: 'DESC',
            media: { displayOrder: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'DESC' },
          },
        })
      : [];

    return buildPage(items, total, pagination);
  }

  async findById(id: string, projectId: string): Promise<Product> {
    const product = await this.resolveProduct(id, projectId);
    void this.productRepository.increment({ id, projectId }, 'viewCount', 1);
    return product;
  }

  private async resolveProduct(id: string, projectId: string): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id, projectId, deletedAt: IsNull() },
      relations: { media: true, categories: true },
      order: { media: { displayOrder: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'DESC' } },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async create(dto: CreateProductDto, projectId: string, userId: string): Promise<Product> {
    const categories = dto.categoryIds?.length
      ? await this.categoriesService.findByIds(dto.categoryIds, projectId)
      : [];

    if (dto.categoryIds?.length && categories.length !== dto.categoryIds.length) {
      throw new BadRequestException('One or more category IDs are invalid');
    }

    const product = this.productRepository.create({
      name: dto.name,
      description: dto.description ?? null,
      price: dto.price,
      stock: dto.stock ?? 0,
      projectId,
      createdBy: userId,
      categories,
    });

    return this.productRepository.save(product);
  }

  async update(id: string, projectId: string, dto: UpdateProductDto, requesterId: string, isAdmin: boolean): Promise<Product> {
    const product = await this.resolveProduct(id, projectId);

    if (!isAdmin && product.createdBy !== requesterId) {
      throw new ForbiddenException('You can only modify your own products');
    }

    if (dto.name !== undefined) {
      product.name = dto.name;
    }

    if (dto.description !== undefined) {
      product.description = dto.description;
    }

    if (dto.price !== undefined) {
      product.price = dto.price;
    }

    if (dto.stock !== undefined) {
      product.stock = dto.stock;
    }

    if (dto.relevanceScore !== undefined) {
      if (!isAdmin) {
        throw new ForbiddenException('Only admins can set the relevance score');
      }
      product.relevanceScore = dto.relevanceScore;
    }

    if (dto.categoryIds !== undefined) {
      const categories = dto.categoryIds.length
        ? await this.categoriesService.findByIds(dto.categoryIds, projectId)
        : [];

      if (dto.categoryIds.length && categories.length !== dto.categoryIds.length) {
        throw new BadRequestException('One or more category IDs are invalid');
      }

      product.categories = categories;
    }

    return this.productRepository.save(product);
  }

  async remove(id: string, projectId: string, requesterId: string, isAdmin: boolean): Promise<void> {
    const product = await this.resolveProduct(id, projectId);

    if (!isAdmin && product.createdBy !== requesterId) {
      throw new ForbiddenException('You can only delete your own products');
    }

    let mediaKeys: string[] = [];

    await this.dataSource.transaction(async (manager) => {
      const deleted = await this.mediaService.softDeleteByProduct(id, projectId, manager);
      mediaKeys = deleted.map((m) => m.key);
      await manager.softRemove(Product, product);
    });

    this.mediaService.deleteObjectsFromStorage(mediaKeys);
  }
}
