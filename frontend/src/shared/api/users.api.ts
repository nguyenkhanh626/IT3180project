import { http } from './client';
import type { PaginatedResponse } from '@/shared/types/api';
import type {
  AdminUser,
  CreateUserPayload,
  ResetPasswordPayload,
  UpdateUserPayload,
  UserListQuery,
} from '@/shared/types/models';

export async function fetchUsers(query: UserListQuery): Promise<PaginatedResponse<AdminUser>> {
  const { data } = await http.get<PaginatedResponse<AdminUser>>('/users', { params: query });
  return data;
}

export async function fetchUser(id: string): Promise<AdminUser> {
  const { data } = await http.get<AdminUser>(`/users/${id}`);
  return data;
}

export async function createUser(payload: CreateUserPayload): Promise<AdminUser> {
  const { data } = await http.post<AdminUser>('/users', payload);
  return data;
}

export async function updateUser(id: string, payload: UpdateUserPayload): Promise<AdminUser> {
  const { data } = await http.patch<AdminUser>(`/users/${id}`, payload);
  return data;
}

export async function resetUserPassword(id: string, payload: ResetPasswordPayload): Promise<void> {
  await http.post(`/users/${id}/reset-password`, payload);
}
