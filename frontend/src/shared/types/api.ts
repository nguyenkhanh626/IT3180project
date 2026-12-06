export interface ApiErrorResponse {
  code: string;
  message: string;
}

export type HealthStatus = 'ok' | 'degraded';
export type ComponentStatus = 'up' | 'down';

export interface HealthResponse {
  status: HealthStatus;
  database: ComponentStatus;
  timestamp: string;
  uptime: number;
  timezone: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface PageQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}
