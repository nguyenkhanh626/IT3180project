import { http } from '@/shared/api/client';
import type {
  RevenueReportResponse,
  TopDiseasesReportResponse,
  TopMedicinesReportResponse,
} from '@/shared/types/models';

/** Khoảng ngày dùng chung cho các API báo cáo: ?from=YYYY-MM-DD&to=YYYY-MM-DD. */
export interface ReportRangeParams {
  from?: string;
  to?: string;
}

export interface TopDiseasesParams extends ReportRangeParams {
  limit?: number;
}

/** Báo cáo doanh thu theo ngày và theo loại phí (GET /reports/revenue - TV3-12). */
export async function getRevenueReport(
  params: ReportRangeParams = {},
): Promise<RevenueReportResponse> {
  const { data } = await http.get<RevenueReportResponse>('/reports/revenue', { params });
  return data;
}

/** Báo cáo top bệnh theo mã ICD-10 của bệnh án đã chốt (GET /reports/top-diseases - TV4-07). */
export async function getTopDiseasesReport(
  params: TopDiseasesParams = {},
): Promise<TopDiseasesReportResponse> {
  const { data } = await http.get<TopDiseasesReportResponse>('/reports/top-diseases', { params });
  return data;
}

/** Báo cáo top thuốc đã cấp phát theo số lượng và doanh thu (GET /reports/top-medicines - TV5-10). */
export async function getTopMedicinesReport(
  params: TopDiseasesParams = {},
): Promise<TopMedicinesReportResponse> {
  const { data } = await http.get<TopMedicinesReportResponse>('/reports/top-medicines', {
    params,
  });
  return data;
}
