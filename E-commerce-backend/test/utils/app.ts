import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { AppModule } from '@/app.module';
import { ResponseInterceptor } from '@/common/interceptors/response.interceptor';
import { OutboxProcessorService } from '@/payments/services/outbox-processor.service';
import { createDatabase, uniqueDbName } from './db';

// Never-block storage so the global throttler (registered via APP_GUARD, which
// .overrideGuard cannot reach) doesn't 429 the rapid-fire test requests.
const noopThrottlerStorage: ThrottlerStorage = {
  increment: async () => ({
    totalHits: 0,
    timeToExpire: 0,
    isBlocked: false,
    timeToBlockExpire: 0,
  }),
};

/**
 * Boots the full app the same way `src/main.ts` does (ValidationPipe +
 * ResponseInterceptor), but with two test-only overrides:
 *  - the throttler guard is disabled so repeated requests don't 429;
 *  - the outbox poller is stubbed so no background work mutates state mid-test.
 */
export async function createTestApp(): Promise<INestApplication> {
  // Each spec gets its own database so parallel jest workers never share a
  // schema (avoids the enum `synchronize` race) or contend over data. DB_NAME
  // must be set before the module compiles so ConfigModule picks it up.
  const dbName = uniqueDbName();
  await createDatabase(dbName);
  process.env.DB_NAME = dbName;

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(ThrottlerStorage)
    .useValue(noopThrottlerStorage)
    .overrideProvider(OutboxProcessorService)
    .useValue({ onModuleInit() {}, onModuleDestroy() {} })
    .compile();

  const app = moduleRef.createNestApplication();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor());

  await app.init();
  return app;
}
