import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { Role } from '../../common/auth.types.js';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { AuthService } from '../auth/auth.service.js';
import {
  CreateUserDto,
  DelUserByIdDto,
  UpdateUserInfoDto,
  UserIdQueryDto,
  UserListDto,
} from './dto/user.dto.js';
import { UserService } from './user.service.js';

@Controller('user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly authService: AuthService,
  ) {}

  // ----------------------- system admin user management -----------------------

  @Post('createUser')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  async createUser(@Body() dto: CreateUserDto) {
    await this.userService.createUser(dto);
    return null;
  }

  /** Legacy placeholder: the controller always returns "测试阶段不可删除". */
  @Post('delUserById')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  delUserById(@Body() _dto: DelUserByIdDto): never {
    throw new BizException(50, '测试阶段不可删除');
  }

  @Post('updateUserInfo')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  async updateUserInfo(@Body() dto: UpdateUserInfoDto, @Res() res: Response) {
    await this.userService.updateUserInfo(dto);
    // Legacy returned gerror.NewCode(gcode.CodeOK, "更新成功").
    res.json({ code: 0, message: '更新成功', data: null, success: true });
  }

  /** Legacy path typo `/user/getUseInfo` is kept as-is (frontend depends on it). */
  @Get('getUseInfo')
  async getUseInfo(
    @CurrentUser() current: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.userService.findOrFail(current.uid);
    if (user.isUpdate === 1) {
      const { token } = await this.authService.issueToken(user);
      this.authService.setAuthCookie(res, token);
      await this.userService.clearIsUpdate(user.id);
    }
    return this.userService.toBaseInfo(user);
  }

  @Get('getUserInfoById')
  async getUserInfoById(@Query() query: UserIdQueryDto) {
    return this.userService.getProfile(query.id);
  }

  /** Frontend/OpenAPI declare GET; legacy cmd.go bound POST. Both are accepted. */
  @Get('getUserList')
  getUserList(@Query() query: UserListDto) {
    return this.userService.list(query);
  }

  @Post('getUserList')
  @HttpCode(200)
  getUserListPost(@Body() body: UserListDto) {
    return this.userService.list(body);
  }
}
