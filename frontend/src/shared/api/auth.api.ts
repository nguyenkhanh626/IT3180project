import { http } from './client';
import type { AuthResponse, LoginPayload, UserProfile } from '@/shared/types/models';

export async function loginRequest(payload: LoginPayload): Promise<AuthResponse> {
  const { data } = await http.post<AuthResponse>('/auth/login', payload);
  return data;
}

export async function logoutRequest(refreshToken: string): Promise<void> {
  await http.post('/auth/logout', { refreshToken });
}

export async function fetchCurrentUser(): Promise<UserProfile> {
  const { data } = await http.get<UserProfile>('/auth/me');
  return data;
}
