import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '@/shared/constants';
import { tokenStorage } from '@/shared/auth/token-storage';
import type { ApiErrorResponse } from '@/shared/types/api';
import type { AuthResponse } from '@/shared/types/models';

/** Sự kiện phát ra khi refresh token thất bại, AuthProvider sẽ lắng nghe để đăng xuất. */
export const AUTH_EXPIRED_EVENT = 'qlkb:auth-expired';

/** Lỗi API đã chuẩn hoá theo định dạng backend: { code, message }. */
export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

// Instance riêng để gọi refresh, tránh đệ quy interceptor.
const raw = axios.create({ baseURL: API_BASE_URL, timeout: 20_000 });

let refreshPromise: Promise<string> | null = null;

function toApiError(error: AxiosError<ApiErrorResponse>): ApiError {
  const payload = error.response?.data;
  if (payload && typeof payload.code === 'string') {
    return new ApiError(payload.code, payload.message, error.response?.status);
  }
  const fallbackMessage =
    error.code === 'ECONNABORTED'
      ? 'Yêu cầu quá thời gian chờ, vui lòng thử lại.'
      : 'Không thể kết nối tới máy chủ.';
  return new ApiError('NETWORK_ERROR', fallbackMessage, error.response?.status);
}

async function requestNewAccessToken(): Promise<string> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    throw new ApiError('TOKEN_INVALID', 'Phiên đăng nhập đã hết hạn.');
  }
  const { data } = await raw.post<AuthResponse>('/auth/refresh', { refreshToken });
  tokenStorage.set(data.accessToken, data.refreshToken);
  return data.accessToken;
}

function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = requestNewAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

http.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const original = error.config as
      (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const url = original?.url ?? '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/refresh');

    if (status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        const newToken = await refreshAccessToken();
        original.headers.set('Authorization', `Bearer ${newToken}`);
        return http(original);
      } catch {
        tokenStorage.clear();
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
        return Promise.reject(toApiError(error));
      }
    }

    return Promise.reject(toApiError(error));
  },
);
