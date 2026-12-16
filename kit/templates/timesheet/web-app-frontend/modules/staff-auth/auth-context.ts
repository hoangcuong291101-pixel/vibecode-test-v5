import { createContext, useContext } from 'react';
import type { User } from './auth-api';

export type AuthContextValue = {
  user: User;
  // Reloads the signed-in user (after a settings change that hides or shows menus).
  refresh: () => void;
  // Ends the session on the server and returns to the sign-in screen. Rejects when the request fails.
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

// For components rendered inside AuthGate.
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthGate');
  return value;
}
export const useIsAdmin = (): boolean => useAuth().user.role === 'admin';
