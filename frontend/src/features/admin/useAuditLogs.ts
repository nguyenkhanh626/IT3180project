import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getAuditLogs, type QueryAuditLogsParams } from '@/shared/api/audit-logs.api';
import { fetchUsers } from '@/shared/api/users.api';

export const auditLogKeys = {
  all: ['audit-logs'] as const,
  list: (params: QueryAuditLogsParams) => ['audit-logs', 'list', params] as const,
  actors: ['audit-logs', 'actors'] as const,
};

/** Nhật ký thao tác có phân trang, giữ dữ liệu cũ khi đổi bộ lọc (TV1-13). */
export function useAuditLogsQuery(params: QueryAuditLogsParams) {
  return useQuery({
    queryKey: auditLogKeys.list(params),
    queryFn: () => getAuditLogs(params),
    placeholderData: keepPreviousData,
  });
}

/** Danh sách nhân viên cho ô lọc "Người thực hiện" (API giới hạn tối đa 100 dòng/trang). */
export function useAuditActorsQuery() {
  return useQuery({
    queryKey: auditLogKeys.actors,
    queryFn: () => fetchUsers({ page: 1, limit: 100 }),
    staleTime: 5 * 60 * 1000,
  });
}
