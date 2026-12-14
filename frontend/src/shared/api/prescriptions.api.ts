import { http } from '@/shared/api/client';
import type { PrescriptionStatus } from '@/shared/types/enums';
import type {
  PaginatedMetaResponse,
  PrescriptionDetail,
  PrescriptionListItem,
} from '@/shared/types/models';

export interface QueryPrescriptionsParams {
  status?: PrescriptionStatus;
  date?: string;
  page?: number;
  limit?: number;
}

export async function getPrescriptions(
  params: QueryPrescriptionsParams = {},
): Promise<PaginatedMetaResponse<PrescriptionListItem>> {
  const { data } = await http.get<PaginatedMetaResponse<PrescriptionListItem>>('/prescriptions', {
    params,
  });
  return data;
}

export async function getPrescriptionById(id: string): Promise<PrescriptionDetail> {
  const { data } = await http.get<PrescriptionDetail>(`/prescriptions/${id}`);
  return data;
}
