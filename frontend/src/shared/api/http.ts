import axios, { AxiosError } from 'axios';
import { API_BASE_URL } from '@/shared/constants';
import type { ApiErrorResponse } from '@/shared/types/api';

/**
 * Lỗi API đã chuẩn hoá theo định dạng backend: { code, message }.
 */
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

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const payload = error.response?.data;

    if (payload && typeof payload.code === 'string') {
      return Promise.reject(new ApiError(payload.code, payload.message, error.response?.status));
    }

    const fallbackMessage =
      error.code === 'ECONNABORTED'
        ? 'Yêu cầu quá thời gian chờ, vui lòng thử lại.'
        : 'Không thể kết nối tới máy chủ.';

    return Promise.reject(
      new ApiError('NETWORK_ERROR', fallbackMessage, error.response?.status),
    );
  },
);
