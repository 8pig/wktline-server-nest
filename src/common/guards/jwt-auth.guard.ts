import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthUser } from '../auth.types.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { BizException } from '../errors/biz.exception.js';

type AuthedRequest = Request & { user?: AuthUser };

/**
 * Replaces GoFrame's `Auth` middleware + gf-jwt token lookup.
 * Lookup order mirrors gf-jwt: header `Token`, query `Token`, cookie `__wkt_tk__`.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = this.extractToken(request);
    if (!token) throw new BizException(401, '请先登录!');

    try {
      const payload = await this.jwt.verifyAsync<Record<string, unknown>>(token);
      request.user = {
        uid: String(payload.uid ?? ''),
        username: String(payload.username ?? ''),
        avatar: String(payload.avatar ?? ''),
        role: String(payload.role ?? ''),
      };
      return true;
    } catch {
      throw new BizException(401, '请先登录!');
    }
  }

  private extractToken(request: AuthedRequest): string | undefined {
    const tokenKey = this.config.get<string>('jwtConfig.jwtKey') ?? 'Token';
    const identityKey = this.config.get<string>('jwtConfig.jwtIdentityKey') ?? 'wkt';
    const cookieKey = this.config.get<string>('jwtConfig.cookieKey') ?? '__wkt_tk__';
    const strip = (value: string): string => {
      const trimmed = value.trim();
      if (identityKey && trimmed.startsWith(`${identityKey} `)) {
        return trimmed.slice(identityKey.length + 1).trim();
      }
      return trimmed;
    };

    const header = request.headers[tokenKey.toLowerCase()];
    if (typeof header === 'string' && header) return strip(header);

    const queryValue = request.query[tokenKey] ?? request.query[tokenKey.toLowerCase()];
    if (typeof queryValue === 'string' && queryValue) return strip(queryValue);

    const cookie = readCookie(request.headers.cookie, cookieKey);
    if (cookie) return strip(cookie);

    return undefined;
  }
}

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return undefined;
}
