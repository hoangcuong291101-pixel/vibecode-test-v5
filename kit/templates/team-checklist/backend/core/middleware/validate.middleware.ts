// Checks a JSON body against a zod schema (common/schemas/) before the controller runs.
// On failure: 400 with the first problem as a Vietnamese sentence. The controller reads the clean value with
// c.req.valid('json'). Rules and messages live in the schema, so routes stay one line each.
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { validator } from 'hono/validator';
import type { AppEnv } from '../types';
import type { z } from 'zod';
import { BusinessError } from '../errors';
import { INVALID_DATA, parseInput } from '../helpers/input';

// Only a JSON object is accepted (an array, a string or a number gives INVALID_DATA). Invalid JSON never gets here:
// Hono throws a 400 that the error handler turns into the same sentence.
export function validateJson<S extends z.ZodType>(schema: S) {
  return validator('json', (value): z.output<S> => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BusinessError(400, INVALID_DATA);
    return parseInput(schema, value);
  });
}

export const validateEmptyBody = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.raw.body !== null && (await c.req.text()) !== '') throw new BusinessError(400, INVALID_DATA);
  await next();
});

// Type of a controller that runs after validateJson: c.req.valid('json') returns T.
export type JsonCtx<T> = Context<AppEnv, string, { out: { json: T } }>;

// Existing feature routes historically read JSON regardless of the Content-Type header.
export function validateRequestJson<S extends z.ZodType<object>>(schema: S) {
  return createMiddleware<AppEnv, string, { out: { json: z.output<S> } }>(async (c, next) => {
    c.req.addValidatedData('json', parseInput(schema, await c.req.json()));
    await next();
  });
}

// Read JSON syntax first. Services call the parser at the previous validation point,
// after checking access where required, so field errors cannot expose protected rows.
export function deferJsonValidation<S extends z.ZodType>(schema: S, optionalBody = false) {
  return createMiddleware<AppEnv, string, { out: { json: () => z.output<S> } }>(async (c, next) => {
    const text = await c.req.text();
    const value: unknown = optionalBody && text === '' ? {} : JSON.parse(text);
    c.req.addValidatedData('json', () => parseInput(schema, value));
    await next();
  });
}

export type DeferredJsonCtx<T> = JsonCtx<() => T>;
