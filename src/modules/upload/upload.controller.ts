import {
  Controller,
  HttpCode,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { BizException } from '../../common/errors/biz.exception.js';
import { UploadService } from './upload.service.js';

@Controller('common')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('upload')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: AuthUser) {
    if (!file) throw new BizException(53, '上传文件不能为空');
    return this.uploadService.saveFile(file, user.uid);
  }
}
