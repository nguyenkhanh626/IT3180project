import { createContext, useContext } from 'react';
import type { LoginPayload, UserProfile } from '@/shared/types/models';

export interface AuthContextValue {
  user: UserProfile | null;
  isInitializing: boolean;
  login: (payload: LoginPayload) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider.');
  }
  return context;
}
