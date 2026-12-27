import { Controller, Get } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { BizException } from '../../common/errors/biz.exception.js';

@Controller()
export class TestController {
  /** Legacy parity: GoFrame's TestConnect returns `gcode.CodeNotImplemented` (58). */
  @Public()
  @Get('test')
  testConnect(): never {
    throw new BizException(58, 'Not Implemented');
  }
}
