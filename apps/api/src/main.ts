import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

export async function createApp() {
  // rawBody: payment webhooks are verified against the exact bytes received.
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    logger: process.env.NODE_ENV === 'test' ? ['error'] : undefined,
  });
  const origins = process.env.CORS_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors({ origin: origins?.length ? origins : true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidUnknownValues: false }));
  app.setGlobalPrefix('v1', { exclude: ['health'] });
  return app;
}

if (require.main === module) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  createApp().then((app) => app.listen(Number(process.env.PORT ?? 4000), '0.0.0.0'));
}
