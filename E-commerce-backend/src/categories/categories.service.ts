import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Category } from './entities/category.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  async findAll(projectId: string): Promise<Category[]> {
    return this.categoryRepository.find({
      where: { projectId, deletedAt: IsNull() },
      order: { name: 'ASC' },
    });
  }

  async findById(id: string, projectId: string): Promise<Category> {
    return this.resolveCategory(id, projectId);
  }

  async create(dto: CreateCategoryDto, projectId: string): Promise<Category> {
    const existing = await this.categoryRepository.findOne({
      where: { name: dto.name, projectId, deletedAt: IsNull() },
    });

    if (existing) {
      throw new ConflictException('Category name already in use');
    }

    const category = this.categoryRepository.create({
      name: dto.name,
      description: dto.description ?? null,
      projectId,
    });

    return this.categoryRepository.save(category);
  }

  async update(id: string, projectId: string, dto: UpdateCategoryDto): Promise<Category> {
    const category = await this.resolveCategory(id, projectId);

    if (dto.name !== undefined) {
      if (dto.name !== category.name) {
        const conflict = await this.categoryRepository.findOne({
          where: { name: dto.name, projectId, deletedAt: IsNull() },
        });

        if (conflict) {
          throw new ConflictException('Category name already in use');
        }
      }

      category.name = dto.name;
    }

    if (dto.description !== undefined) {
      category.description = dto.description;
    }

    return this.categoryRepository.save(category);
  }

  async remove(id: string, projectId: string): Promise<void> {
    const category = await this.resolveCategory(id, projectId);
    await this.categoryRepository.softRemove(category);
  }

  async findByIds(ids: string[], projectId: string): Promise<Category[]> {
    return this.categoryRepository.find({
      where: { id: In(ids), projectId, deletedAt: IsNull() },
    });
  }

  private async resolveCategory(id: string, projectId: string): Promise<Category> {
    const category = await this.categoryRepository.findOne({
      where: { id, projectId, deletedAt: IsNull() },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }
}
