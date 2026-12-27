import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { diskStorage } from 'multer';
import { Resource } from '../../database/entities.js';
import { UploadController } from './upload.controller.js';
import { UploadService } from './upload.service.js';

function parseSize(size: string): number {
  const match = /^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/i.exec(size.trim());
  if (!match) return 200 * 1024 * 1024;
  const factors: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 };
  return Math.floor(Number(match[1]) * (factors[(match[2] ?? 'b').toLowerCase()] ?? 1));
}

@Module({
  imports: [
    TypeOrmModule.forFeature([Resource]),
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const dir = resolve(process.cwd(), config.get<string>('upload.dir') ?? './upload', 'tmp');
        return {
          storage: diskStorage({
            destination: (_req, _file, cb) => {
              mkdirSync(dir, { recursive: true });
              cb(null, dir);
            },
            filename: (_req, _file, cb) => cb(null, `${randomUUID()}.tmp`),
          }),
          limits: {
            fileSize: parseSize(config.get<string>('server.clientMaxBodySize') ?? '200MB'),
          },
        };
      },
    }),
  ],
  controllers: [UploadController],
  providers: [UploadService],
})
export class UploadModule {}
