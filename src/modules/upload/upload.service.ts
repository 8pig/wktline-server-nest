import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rename, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Repository } from 'typeorm';
import { Resource } from '../../database/entities.js';

/** Busboy decodes the multipart filename as latin1; restore UTF-8 when it is valid. */
function decodeOriginalName(name: string): string {
  if (!/[\u0080-\u00ff]/.test(name)) return name;
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? name : decoded;
}

/** Legacy rule: text after the last dot (whole name if there is none), hardened against path chars. */
function extractSuffix(name: string): string {
  const raw = name.split('.').pop() ?? '';
  const suffix = raw.replace(/[\\/:*?"<>|\s]/g, '');
  return suffix || 'bin';
}

function hashFile(filePath: string): Promise<string> {
  return new Promise((resolveHash, reject) => {
    const hash = createHash('md5');
    createReadStream(filePath)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolveHash(hash.digest('hex')))
      .on('error', reject);
  });
}

@Injectable()
export class UploadService {
  constructor(
    @InjectRepository(Resource) private readonly resources: Repository<Resource>,
    private readonly config: ConfigService,
  ) {}

  async saveFile(file: Express.Multer.File, uid: string) {
    const originalName = decodeOriginalName(file.originalname);
    const suffix = extractSuffix(originalName);
    try {
      const hash = await hashFile(file.path);
      const existing = await this.resources.findOne({ where: { hash } });
      if (existing) {
        await unlink(file.path).catch(() => undefined);
        return {
          id: existing.id,
          name: existing.name ?? originalName,
          type: existing.type ?? suffix,
          url: existing.url ?? '',
        };
      }

      const rootDir = resolve(process.cwd(), this.config.get<string>('upload.dir') ?? './upload');
      const filesDir = resolve(rootDir, 'files');
      await mkdir(filesDir, { recursive: true });
      const fileName = `${hash}.${suffix}`;
      await rename(file.path, resolve(filesDir, fileName));

      const baseUrl = (this.config.get<string>('upload.baseUrl') ?? '').replace(/\/+$/, '');
      const url = `${baseUrl}/upload/${fileName}`;
      const id = randomBytes(16).toString('hex');
      const now = new Date();
      await this.resources.insert({
        id,
        name: originalName,
        url,
        type: suffix,
        size: String(file.size),
        hash,
        bucketHash: hash,
        creatorId: uid,
        createdAt: now,
        updatedAt: now,
      });
      return { id, name: originalName, type: suffix, url };
    } catch (error) {
      await unlink(file.path).catch(() => undefined);
      throw error;
    }
  }
}
