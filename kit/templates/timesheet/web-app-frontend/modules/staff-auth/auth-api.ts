import type { SignInInput } from 'backend/contract';
import { ApiError, request } from '../../core/api/client';

export type User = {
  id: number; username: string; displayName: string; employeeId: number | null;
  role: 'admin' | 'employee'; scheduleType: 'fixed' | 'shift' | null;
  // False when the admin turned off this employee's schedule type (the schedule menu hides).
  scheduleEnabled: boolean;
};
export type Me = { user: User; now: string };
export const signIn = (values: SignInInput) =>
  request<{ user: User }>('POST', '/auth/sign-in', values).then(result => result.user);
export const signOut = () => request<{ ok: boolean }>('POST', '/auth/sign-out');
export async function getMe(): Promise<Me | null> {
  try {
    return await request<Me>('GET', '/auth/me');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
