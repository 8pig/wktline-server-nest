import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Response } from 'express';
import { Repository } from 'typeorm';
import { BizException } from '../../common/errors/biz.exception.js';
import { User } from '../../database/entities.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Legacy parity: plaintext username/password comparison (password is stored unhashed). */
  async login(username: string, password: string): Promise<User> {
    const user = await this.users.findOne({ where: { username, password } });
    if (!user) throw new BizException(53, '用户名或密码错误');
    return user;
  }

  async issueToken(user: User): Promise<{ token: string; expire: string }> {
    const payload = {
      uid: String(user.id),
      username: user.username ?? '',
      avatar: user.avatar ?? '',
      role: user.role ?? '',
    };
    const token = await this.jwt.signAsync(payload);
    const days = Number(this.config.get('jwtConfig.jwtExpire') ?? 30);
    const expire = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    return { token, expire };
  }

  setAuthCookie(res: Response, token: string): void {
    const cookieKey = this.config.get<string>('jwtConfig.cookieKey') ?? '__wkt_tk__';
    const days = Number(this.config.get('jwtConfig.jwtExpire') ?? 30);
    res.cookie(cookieKey, token, {
      path: '/',
      httpOnly: false,
      expires: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
    });
  }
}
