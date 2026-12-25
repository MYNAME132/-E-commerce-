import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Session } from './entities/session.entity';

/**
 * Makes the Session repository injectable application-wide so JwtAuthGuard
 * (used across the auth, users, products and orders controllers) can resolve
 * it without each feature module having to register the entity itself.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Session])],
  exports: [TypeOrmModule],
})
export class SessionModule {}
