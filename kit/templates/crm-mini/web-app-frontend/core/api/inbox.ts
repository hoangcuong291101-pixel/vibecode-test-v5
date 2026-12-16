import { markNotificationReadSchema, respondSchema } from 'backend/contract';
import { request, requestJson, toQuery } from './client';
import type { Invitation, Notification, Ok, Page } from './types';

// Personal routes: invitations to me and notifications. None needs X-Workspace-Id.
export const listMyInvitations = () => request<{ items: Invitation[] }>('GET', '/invitations').then((result) => result.items);

export const answerInvitation = (invitationId: number, action: 'accept' | 'decline') =>
  requestJson<Invitation>('PATCH', `/invitations/${invitationId}`, respondSchema, { action });

export const listNotifications = (page = 1) =>
  request<Page<Notification> & { unread: number }>('GET', `/notifications${toQuery({ page })}`);

export const getUnreadCount = () => request<{ unread: number }>('GET', '/notifications/unread-count').then((result) => result.unread);

export const markNotificationRead = (notificationId: number) =>
  requestJson<Notification>('PATCH', `/notifications/${notificationId}`, markNotificationReadSchema, { read: true });

export const markAllNotificationsRead = () => request<Ok>('POST', '/notifications/read-all');
