// LAYER 2 · controllers: document download and deletion.
import { createR2Storage } from '../../core/lib/r2-storage';
import * as filesService from './file.service';
import { currentUser, idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import { parseId } from '../../core/helpers/validation';

const context = (c: Ctx) => ({ db: c.env.DB, bucket: createR2Storage(c.env.FILES), userId: currentUser(c) });

export async function getFile(c: Ctx) {
  const file = await filesService.getFile(context(c), parseId(idParam(c), 'Không tìm thấy tệp này.'));
  const download = c.req.query('download') === '1';
  const disposition = download ? 'attachment' : 'inline';
  const encodedName = encodeURIComponent(file.originalName);
  return new Response(file.body, {
    headers: {
      'content-type': file.contentType,
      'content-length': String(file.size),
      'content-disposition': `${disposition}; filename*=UTF-8''${encodedName}`,
      'cache-control': 'private, max-age=3600',
      'x-content-type-options': 'nosniff',
    },
  });
}

export async function deleteFile(c: Ctx) {
  await filesService.deleteFile(context(c), parseId(idParam(c), 'Không tìm thấy tệp này.'));
  return c.json({ ok: true });
}
