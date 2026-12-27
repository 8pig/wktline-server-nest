import { ValidationError } from 'class-validator';
import { BizException } from './errors/biz.exception.js';

function flatten(errors: ValidationError[], result: string[] = []): string[] {
  for (const error of errors) {
    if (error.constraints) {
      // Legacy gvalid reports one message per field; keep the first (usually the `required` rule).
      const first = Object.values(error.constraints)[0];
      if (first && !result.includes(first)) result.push(first);
    }
    if (error.children?.length) flatten(error.children, result);
  }
  return result;
}

/**
 * GoFrame validation failures surface as code 51 (`CodeValidationFailed`) with the text of the
 * validation message in `message`.
 */
export function validationExceptionFactory(errors: ValidationError[]): BizException {
  const messages = flatten(errors);
  return new BizException(51, messages.join('; ') || '参数校验失败');
}
