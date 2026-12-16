// Turns every error into { error: "<Vietnamese sentence>" } (plus `code` when the service gives one).
import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from '../types';
import { BusinessError } from '../errors';
import { INVALID_DATA } from '../helpers/input';

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) => c.json({ error: 'Không tìm thấy đường dẫn này.' }, 404);

export const errorHandler: ErrorHandler<AppEnv> = (error, c) => {
  if (error instanceof BusinessError) {
    return c.json(error.code ? { error: error.message, code: error.code } : { error: error.message }, error.status);
  }
  // Hono throws a 400 HTTPException (or a SyntaxError) when the body is not valid JSON or not sent as JSON.
  if (error instanceof SyntaxError || (error instanceof HTTPException && error.status === 400)) {
    return c.json({ error: INVALID_DATA }, 400);
  }
  console.error(error);
  return c.json({ error: 'Có lỗi xảy ra, vui lòng thử lại.' }, 500);
};
