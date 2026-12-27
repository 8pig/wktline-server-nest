import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const user = await this.authService.login(dto.username, dto.password);
    const { token, expire } = await this.authService.issueToken(user);
    this.authService.setAuthCookie(res, token);
    return {
      id: Number(user.id),
      username: user.username ?? '',
      nickname: user.nickname ?? '',
      avatar: user.avatar ?? '',
      role: user.role,
      status: user.status,
      token,
      expire,
    };
  }

  /**
   * Legacy `POST /auth` is a placeholder that dereferences a missing user (panics in Go).
   * BUGFIX: return the domain error code instead of crashing.
   */
  @Public()
  @Post('auth')
  @HttpCode(200)
  auth(): never {
    throw new BizException(10002, '用户不存在');
  }
}
