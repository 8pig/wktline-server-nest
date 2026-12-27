import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { BizException } from '../errors/biz.exception.js';

interface ErrorEnvelope {
  code: number;
  message: string;
  data: null;
  success: false;
}

/**
 * Legacy contract: HTTP 200 with `{ code, message, data, success }`.
 * GoFrame codes: 50 internal error, 51 validation failed, 52 db error, 53 invalid parameter.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;

    let code = 50;
    let message = 'Internal Server Error';

    if (exception instanceof BizException) {
      code = exception.code;
      message = exception.message;
    } else if (exception instanceof HttpException) {
      const status = exception.getStatus();
      code = status === 400 ? 51 : status;
      const response = exception.getResponse();
      if (typeof response === 'string') {
        message = response;
      } else if (response && typeof response === 'object') {
        const raw = (response as { message?: unknown }).message;
        message = Array.isArray(raw) ? raw.join('; ') : String(raw ?? exception.message);
      } else {
        message = exception.message;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      this.logger.error(exception.stack);
    }

    const body: ErrorEnvelope = { code, message, data: null, success: false };
    res.status(200).json(body);
  }
}
