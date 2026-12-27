import { randomBytes } from 'node:crypto';

/** 32-char hex id (fits every varchar(32) id column used by the legacy schema). */
export const genId = (): string => randomBytes(16).toString('hex');
