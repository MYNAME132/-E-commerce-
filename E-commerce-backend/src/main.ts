import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(new LoggingInterceptor(), new ResponseInterceptor());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('E-Commerce API')
    .setDescription(
      `Multi-tenant e-commerce backend API.

**All responses are wrapped in:**
\`\`\`json
{ "success": true, "data": <payload> }
\`\`\`
The schemas shown below describe the \`data\` field.

**Authentication flow:**
1. A project (tenant) is auto-seeded from \`DEFAULT_PROJECT_PUBLIC_KEY\` in \`.env\`.
2. \`POST /auth/register\` or \`POST /auth/login\` with \`{ publicKey, email, password }\` → receive \`accessToken\` + \`refreshToken\`.
3. For all other endpoints, send \`X-Public-Key: <uuid>\` header + \`Authorization: Bearer <accessToken>\`.
4. When the access token expires (15 min), call \`POST /auth/refresh\` with \`{ publicKey, token: refreshToken }\`.`,
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'X-Public-Key' },
      'X-Public-Key',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('swagger', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  console.log(`Application running on http://localhost:${port}`);
  console.log(`Swagger UI available at http://localhost:${port}/swagger`);
}

bootstrap();
