import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { CreateMessageDto, MessageDetailDto, ReadMessageDto } from './dto/message.dto.js';
import { GetMessageListDto } from './dto/get-message-list.dto.js';
import { MessageService } from './message.service.js';

@Controller('message')
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  /** Legacy parity: the controller returns `gcode.CodeNotImplemented` (58). */
  @Post('addMsg')
  @HttpCode(200)
  createMessage(@Body() _dto: CreateMessageDto): never {
    throw new BizException(58, 'Not Implemented');
  }

  @Get('getMsgList')
  getMsgList(@CurrentUser() user: AuthUser, @Query() query: GetMessageListDto) {
    return this.messageService.list(user.uid, query);
  }

  @Post('readMsg')
  @HttpCode(200)
  async readMsg(@CurrentUser() user: AuthUser, @Body() dto: ReadMessageDto) {
    await this.messageService.read(user.uid, dto.id);
    return null;
  }

  @Post('getMsgDetail')
  @HttpCode(200)
  getMsgDetail(@CurrentUser() user: AuthUser, @Body() dto: MessageDetailDto) {
    return this.messageService.detail(user.uid, dto.id);
  }

  @Post('getMsgUnreadCount')
  @HttpCode(200)
  getMsgUnreadCount(@CurrentUser() user: AuthUser) {
    return this.messageService.unreadCount(user.uid);
  }
}
