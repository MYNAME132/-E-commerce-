import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThan } from 'typeorm';
import { Request } from 'express';
import { Session } from '../../auth/entities/session.entity';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing authorization header');
    }

    const hash = authHeader.slice(7);
    const project = (request as unknown as { project?: { id: string } }).project;

    if (!project) {
      throw new UnauthorizedException('Missing project context');
    }

    const session = await this.sessionRepository.findOne({
      where: {
        hash,
        projectId: project.id,
        deletedAt: IsNull(),
        hashExpiresAt: MoreThan(new Date()),
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    (request as unknown as { jwt: string }).jwt = session.token;

    return (await super.canActivate(context)) as boolean;
  }
}
