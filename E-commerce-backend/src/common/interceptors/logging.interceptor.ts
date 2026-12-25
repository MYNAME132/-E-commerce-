import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';

const SENSITIVE_KEYS = new Set(['password', 'token', 'refreshToken', 'accessToken']);

function maskBody(body: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    result[key] = SENSITIVE_KEYS.has(key) ? '***' : value;
  }
  return result;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const { method, url, body } = req;
    const start = Date.now();

    const hasBody = body && typeof body === 'object' && Object.keys(body).length > 0;
    const bodyStr = hasBody ? ` — body: ${JSON.stringify(maskBody(body as Record<string, unknown>))}` : '';

    this.logger.log(`→ ${method} ${url}${bodyStr}`);

    return next.handle().pipe(
      tap(() => {
        this.logger.log(`← ${method} ${url} ${res.statusCode} (${Date.now() - start}ms)`);
      }),
    );
  }
}
