// Image upload/delete. Upload uses XMLHttpRequest (not fetch) because only XHR reports upload progress.
import { positiveIdSchema } from 'backend/contract';
import { uploadPurposeSchema, type UploadPurpose } from 'backend/contract';
import { ApiError, request } from './client';
import type { Ok, UploadedFile } from './types';

export type { UploadPurpose };

const workspaceIdSchema = positiveIdSchema('Nhóm không hợp lệ.');

// purpose 'comment' needs workspaceId (sent as the X-Workspace-Id header). Never set Content-Type by hand: the browser adds the multipart boundary.
export function uploadImage(file: File, options: { purpose: UploadPurpose; workspaceId?: number; onProgress?: (percent: number) => void }): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const purpose = uploadPurposeSchema.safeParse(options.purpose);
    if (!purpose.success) {
      reject(new ApiError(400, purpose.error.issues[0].message));
      return;
    }
    if (purpose.data === 'comment' && !workspaceIdSchema.safeParse(options.workspaceId).success) {
      reject(new ApiError(400, 'Nhóm không hợp lệ.'));
      return;
    }
    const form = new FormData();
    form.set('purpose', purpose.data);
    form.set('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads');
    xhr.withCredentials = true;
    if (purpose.data === 'comment') xhr.setRequestHeader('X-Workspace-Id', String(options.workspaceId));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) options.onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Không kết nối được máy chủ. Hãy thử lại.'));
    xhr.onload = () => {
      let data: { error?: string; code?: string } & Partial<UploadedFile> = {};
      try {
        data = JSON.parse(xhr.responseText) as typeof data;
      } catch {
        // Not JSON: the generic message below is used.
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as UploadedFile);
      else reject(new ApiError(xhr.status, data.error ?? 'Không tải được ảnh. Hãy thử lại.', data.code));
    };
    xhr.send(form);
  });
}

// Only for a picture that is not attached yet (taken out of a form before sending).
export const deleteFile = (id: number) => request<Ok>('DELETE', `/files/${id}`);
