// LAYER 2 · controllers: image upload and download (multipart in, bytes out).
import { createR2Storage } from '../../core/lib/r2-storage';
import * as filesService from './file.service';
import { currentUser, idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';

const context = (c: Ctx) => ({ db: c.env.DB, bucket: createR2Storage(c.env.FILES), userId: currentUser(c) });

export async function upload(c: Ctx) {
  const info = await filesService.upload(context(c), c.req.raw, () => c.req.parseBody({ all: true }), c.req.header('X-Workspace-Id'));
  return c.json(info, 201);
}

export async function getFile(c: Ctx) {
  const file = await filesService.getFile(context(c), idParam(c));
  return new Response(file.body, {
    headers: {
      'content-type': file.contentType,
      'content-length': String(file.size),
      'cache-control': 'private, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': 'sandbox',
    },
  });
}

export async function deleteFile(c: Ctx) {
  await filesService.deleteFile(context(c), idParam(c));
  return c.json({ ok: true });
}
