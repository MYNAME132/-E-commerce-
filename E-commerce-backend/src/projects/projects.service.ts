import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Project } from './entities/project.entity';

@Injectable()
export class ProjectsService implements OnModuleInit {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const projectName = this.configService.get<string | null>('seed.projectName');
    const projectPublicKey = this.configService.get<string | null>('seed.projectPublicKey');

    if (!projectName || !projectPublicKey) {
      return;
    }

    const existing = await this.projectRepository.findOne({
      where: { publicKey: projectPublicKey },
      withDeleted: true,
    });

    if (existing) {
      this.logger.log(`Default project already exists — public key: ${projectPublicKey}`);
      return;
    }

    const project = this.projectRepository.create({
      name: projectName,
      publicKey: projectPublicKey,
    });

    await this.projectRepository.save(project);
    this.logger.log(`Default project seeded — name: "${projectName}", public key: ${projectPublicKey}`);
  }

  async findByPublicKey(publicKey: string): Promise<Project | null> {
    return this.projectRepository.findOne({
      where: { publicKey, deletedAt: IsNull() },
    });
  }
}
