import { createContext, useContext } from 'react';
import type { User } from '../../core/api/auth';

export type AuthContextValue = {
  user: User;
  // Replaces the signed-in user after a profile or avatar change, so the side bar updates at once.
  setUser: (user: User) => void;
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
