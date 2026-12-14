import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getInventoryAlerts } from '@/shared/api/inventory.api';
import {
  getRevenueReport,
  getTopDiseasesReport,
  getTopMedicinesReport,
} from '@/shared/api/reports.api';

export interface DashboardRangeParams {
  from: string;
  to: string;
}

export const dashboardKeys = {
  all: ['reports'] as const,
  revenue: (params: DashboardRangeParams) => ['reports', 'revenue', params] as const,
  topDiseases: (params: DashboardRangeParams) => ['reports', 'top-diseases', params] as const,
  topMedicines: (params: DashboardRangeParams) => ['reports', 'top-medicines', params] as const,
  inventoryAlerts: ['inventory-alerts'] as const,
};

/** Doanh thu theo ngày + theo loại phí (TV3-12). */
export function useRevenueReportQuery(params: DashboardRangeParams) {
  return useQuery({
    queryKey: dashboardKeys.revenue(params),
    queryFn: () => getRevenueReport(params),
    placeholderData: keepPreviousData,
  });
}

/** Top 10 bệnh theo ICD-10 (TV4-07). */
export function useTopDiseasesQuery(params: DashboardRangeParams) {
  return useQuery({
    queryKey: dashboardKeys.topDiseases(params),
    queryFn: () => getTopDiseasesReport({ ...params, limit: 10 }),
    placeholderData: keepPreviousData,
  });
}

/** Top 10 thuốc đã cấp phát (TV5-10). */
export function useTopMedicinesQuery(params: DashboardRangeParams) {
  return useQuery({
    queryKey: dashboardKeys.topMedicines(params),
    queryFn: () => getTopMedicinesReport({ ...params, limit: 10 }),
    placeholderData: keepPreviousData,
  });
}

/** Cảnh báo kho (TV5-08) - dùng chung cache key với trang kho thuốc. */
export function useInventoryAlertsQuery() {
  return useQuery({
    queryKey: dashboardKeys.inventoryAlerts,
    queryFn: () => getInventoryAlerts(),
  });
}
