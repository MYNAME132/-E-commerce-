import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProjectsService } from '../../projects/projects.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class ProjectGuard implements CanActivate {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const publicKey = request.headers['x-public-key'];

    if (!publicKey) {
      throw new UnauthorizedException('X-Public-Key header is required');
    }

    const project = await this.projectsService.findByPublicKey(publicKey);

    if (!project) {
      throw new UnauthorizedException('Invalid public key');
    }

    request.project = project;
    return true;
  }
}
