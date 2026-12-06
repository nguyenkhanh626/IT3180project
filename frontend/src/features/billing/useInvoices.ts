import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelInvoice,
  type CancelInvoicePayload,
  getInvoiceById,
  getInvoices,
  payInvoice,
  type PayInvoicePayload,
  type QueryInvoicesParams,
} from '@/shared/api/invoices.api';

export const invoicesKeys = {
  all: ['invoices'] as const,
  list: (params: QueryInvoicesParams) => ['invoices', 'list', params] as const,
  detail: (id: string) => ['invoices', 'detail', id] as const,
};

export function useInvoicesQuery(params: QueryInvoicesParams) {
  return useQuery({
    queryKey: invoicesKeys.list(params),
    queryFn: () => getInvoices(params),
    placeholderData: keepPreviousData,
  });
}

export function useInvoiceDetailQuery(id: string | null) {
  return useQuery({
    queryKey: invoicesKeys.detail(id ?? ''),
    queryFn: () => getInvoiceById(id!),
    enabled: Boolean(id),
  });
}

export function usePayInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PayInvoicePayload }) =>
      payInvoice(id, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: invoicesKeys.all });
      void queryClient.invalidateQueries({
        queryKey: invoicesKeys.detail(variables.id),
      });
    },
  });
}

export function useCancelInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CancelInvoicePayload }) =>
      cancelInvoice(id, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: invoicesKeys.all });
      void queryClient.invalidateQueries({
        queryKey: invoicesKeys.detail(variables.id),
      });
    },
  });
}
