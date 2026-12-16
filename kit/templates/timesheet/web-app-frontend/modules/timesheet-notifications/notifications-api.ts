import type { NoticeKind } from 'backend/contract';
import { request } from '../../core/api/client';

export type Notice = { id: number; kind: NoticeKind; message: string; link: string; createdAt: string; read: boolean };
export const getNotices = () => request<{ items: Notice[]; unread: number }>('GET', '/notifications');
export const readNotice = (id: number) => request<Notice>('PATCH', '/notifications/' + id, { read: true });
export const readAllNotices = () => request<{ ok: true }>('POST', '/notifications/read-all');
