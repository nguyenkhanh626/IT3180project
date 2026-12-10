import { http } from './client';
import type { AuditAction } from '@/shared/types/enums';
import type { AuditLogItem, PaginatedMetaResponse } from '@/shared/types/models';

/** Bộ lọc danh sách nhật ký thao tác (GET /audit-logs - TV1-13). */
export interface QueryAuditLogsParams {
  entity?: string;
  action?: AuditAction;
  actorId?: string;
  entityId?: string;
  /** Ngày bắt đầu, định dạng YYYY-MM-DD (giờ nghiệp vụ Asia/Ho_Chi_Minh). */
  from?: string;
  /** Ngày kết thúc, tính trọn ngày, định dạng YYYY-MM-DD. */
  to?: string;
  page?: number;
  limit?: number;
}

/** Nhật ký thao tác dành cho quản trị viên (chỉ role admin). */
export async function getAuditLogs(
  params: QueryAuditLogsParams = {},
): Promise<PaginatedMetaResponse<AuditLogItem>> {
  const { data } = await http.get<PaginatedMetaResponse<AuditLogItem>>('/audit-logs', { params });
  return data;
}
