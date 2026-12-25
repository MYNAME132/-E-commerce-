import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request } from 'express';

@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Request): Promise<string> {
    const auth = req.headers['authorization'];

    if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
      return auth.slice(7);
    }

    return req.ip ?? req.socket.remoteAddress ?? 'unknown';
  }
}
