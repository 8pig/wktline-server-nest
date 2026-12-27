import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded } from 'express';
import { resolve } from 'node:path';
import { AppModule } from './app.module.js';
import { appConfig } from './config/configuration.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.enableCors({ origin: true, credentials: true });
  app.use(json({ limit: '200mb' }));
  app.use(urlencoded({ extended: true, limit: '200mb' }));
  // Local uploads: only `<upload.dir>/files` is public, served at `/upload/<file>`.
  app.useStaticAssets(resolve(process.cwd(), appConfig.upload.dir, 'files'), { prefix: '/upload/' });

  const port = Number(appConfig.server.address.replace(':', '')) || 9002;
  await app.listen(port, '0.0.0.0');
  Logger.log(`wktline-server-nest listening on :${port}`, 'Bootstrap');
}
await bootstrap();
