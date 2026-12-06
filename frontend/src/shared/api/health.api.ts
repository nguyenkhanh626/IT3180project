import { useQuery } from '@tanstack/react-query';
import { http } from './http';
import type { HealthResponse } from '@/shared/types/api';

export const healthQueryKey = ['health'] as const;

export async function fetchHealth(): Promise<HealthResponse> {
  const { data } = await http.get<HealthResponse>('/health');
  return data;
}

export function useHealthQuery() {
  return useQuery({
    queryKey: healthQueryKey,
    queryFn: fetchHealth,
    refetchInterval: 30_000,
  });
}
