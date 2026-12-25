import {
  Injectable,
  NotFoundException,
  ConflictException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, DataSource, QueryFailedError } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { User, UserRole } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ProjectsService } from '../projects/projects.service';
import { MediaService } from '../media/media.service';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly projectsService: ProjectsService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    private readonly mediaService: MediaService,
  ) {}

  async onModuleInit(): Promise<void> {
    const adminEmail = this.configService.get<string | null>('seed.adminEmail');
    const adminPassword = this.configService.get<string | null>('seed.adminPassword');
    const projectPublicKey = this.configService.get<string | null>('seed.projectPublicKey');

    if (!adminEmail || !adminPassword || !projectPublicKey) {
      return;
    }

    const project = await this.projectsService.findByPublicKey(projectPublicKey);

    if (!project) {
      this.logger.warn('Default project not found — skipping admin seed');
      return;
    }

    const existing = await this.findByEmailAndProject(adminEmail, project.id);

    if (existing) {
      this.logger.log(`Default admin already exists — email: ${adminEmail}`);
      return;
    }

    await this.create({ email: adminEmail, password: adminPassword, role: UserRole.ADMIN }, project.id);
    this.logger.log(`Default admin seeded — email: ${adminEmail}`);
  }

  async findByEmailAndProject(email: string, projectId: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email, projectId, deletedAt: IsNull() },
    });
  }

  async findForAuth(email: string, projectId: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .andWhere('user.project_id = :projectId', { projectId })
      .andWhere('user.deleted_at IS NULL')
      .getOne();
  }

  async findById(id: string, projectId: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id, projectId, deletedAt: IsNull() },
      relations: { avatar: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findAll(projectId: string): Promise<User[]> {
    return this.userRepository.find({
      where: { projectId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  async create(dto: CreateUserDto, projectId: string): Promise<User> {
    const existing = await this.findByEmailAndProject(dto.email, projectId);

    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = this.userRepository.create({
      email: dto.email,
      password: hashedPassword,
      name: dto.name ?? null,
      role: dto.role,
      projectId,
    });

    try {
      return await this.userRepository.save(user);
    } catch (err) {
      if (err instanceof QueryFailedError && (err as unknown as { code?: string }).code === '23505') {
        throw new ConflictException('Email already in use');
      }

      throw err;
    }
  }

  async update(id: string, projectId: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id, projectId);

    if (dto.name !== undefined) {
      user.name = dto.name;
    }

    if (dto.role !== undefined) {
      user.role = dto.role;
    }

    return this.userRepository.save(user);
  }

  async remove(id: string, projectId: string): Promise<void> {
    const user = await this.findById(id, projectId);

    let mediaKeys: string[] = [];

    await this.dataSource.transaction(async (manager) => {
      const deleted = await this.mediaService.softDeleteByUser(id, projectId, manager);
      mediaKeys = deleted.map((m) => m.key);
      await manager.softRemove(User, user);
    });

    this.mediaService.deleteObjectsFromStorage(mediaKeys);
  }
}
