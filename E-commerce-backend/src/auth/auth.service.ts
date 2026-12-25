import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThan, DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { Session } from './entities/session.entity';
import { User } from '../users/entities/user.entity';
import { Project } from '../projects/entities/project.entity';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  private sha256(input: string): string {
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  private buildRefreshToken(userId: string) {
    const jwtSecret = this.configService.get<string>('jwt.secret') as string;
    const refreshExpiresIn = this.configService.get<string>('jwt.refreshExpiresIn') as string;

    const refreshToken = this.jwtService.sign(
      { sub: userId },
      { secret: jwtSecret, expiresIn: refreshExpiresIn },
    );

    const refreshSignature = refreshToken.split('.').pop() as string;
    const decoded = this.jwtService.decode(refreshToken) as { exp: number };
    const expiresAt = new Date(decoded.exp * 1000);

    return { refreshToken, refreshSignature, expiresAt };
  }

  private buildAccessToken(user: User, refreshSignature: string) {
    const jwtSecret = this.configService.get<string>('jwt.secret') as string;
    const accessExpiresIn = this.configService.get<string>('jwt.accessExpiresIn') as string;

    const accessToken = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        projectId: user.projectId,
        refresh_sign: refreshSignature,
      },
      { secret: jwtSecret, expiresIn: accessExpiresIn },
    );

    const signature = accessToken.split('.').pop() as string;
    const hash = this.sha256(signature);
    const decoded = this.jwtService.decode(accessToken) as { exp: number };
    const hashExpiresAt = new Date(decoded.exp * 1000);

    return { accessToken, hash, hashExpiresAt };
  }

  private async issueTokens(user: User, manager: EntityManager) {
    const refresh = this.buildRefreshToken(user.id);
    const access = this.buildAccessToken(user, refresh.refreshSignature);

    const session = manager.create(Session, {
      hash: access.hash,
      refreshSignature: refresh.refreshSignature,
      token: access.accessToken,
      hashExpiresAt: access.hashExpiresAt,
      expiresAt: refresh.expiresAt,
      userId: user.id,
      projectId: user.projectId,
    });

    await manager.save(session);

    return {
      accessToken: access.hash,
      refreshToken: refresh.refreshToken,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }

  async register(dto: RegisterDto, project: Project) {
    const existing = await this.usersService.findByEmailAndProject(dto.email, project.id);

    if (existing) {
      throw new ConflictException('Email already in use');
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const hashedPassword = await bcrypt.hash(dto.password, 10);

        const user = manager.create(User, {
          email: dto.email,
          password: hashedPassword,
          name: dto.name ?? null,
          projectId: project.id,
        });

        await manager.save(user);

        return this.issueTokens(user, manager);
      });
    } catch (err) {
      if (err instanceof QueryFailedError && (err as unknown as { code?: string }).code === '23505') {
        throw new ConflictException('Email already in use');
      }

      throw err;
    }
  }

  async login(dto: LoginDto, project: Project) {
    const user = await this.usersService.findForAuth(dto.email, project.id);

    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(dto.password, user.password);

    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.dataSource.transaction((manager) => this.issueTokens(user, manager));
  }

  async refresh(dto: RefreshDto, project: Project) {
    const jwtSecret = this.configService.get<string>('jwt.secret') as string;

    try {
      this.jwtService.verify(dto.refreshToken, { secret: jwtSecret });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const refreshSignature = dto.refreshToken.split('.').pop() as string;

    const session = await this.sessionRepository.findOne({
      where: {
        refreshSignature,
        projectId: project.id,
        deletedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      relations: ['user'],
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const access = this.buildAccessToken(session.user, refreshSignature);

    await this.sessionRepository.update(session.id, {
      hash: access.hash,
      token: access.accessToken,
      hashExpiresAt: access.hashExpiresAt,
    });

    return { accessToken: access.hash };
  }

  async logout(hash: string, projectId: string): Promise<void> {
    await this.sessionRepository.softDelete({ hash, projectId });
  }
}
