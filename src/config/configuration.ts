import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load } from 'js-yaml';

export interface WktConfig {
  server: { address: string; clientMaxBodySize: string };
  database: {
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
  };
  jwtConfig: {
    cookieKey: string;
    encryptionKey: string;
    jwtKey: string;
    jwtIdentityKey: string;
    jwtExpire: number;
  };
  upload: { baseUrl: string; dir: string };
}

const file = process.env.WKT_CONFIG ?? resolve(process.cwd(), 'config/config.yaml');
const config = load(readFileSync(file, 'utf8')) as WktConfig;

export const appConfig = config;
export default () => config;
