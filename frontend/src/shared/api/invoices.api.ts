import { http } from '@/shared/api/client';
import type { InvoiceStatus, PaymentMethod } from '@/shared/types/enums';
import type {
  Invoice,
  InvoiceListItem,
  PaginatedMetaResponse,
  RevenueReportResponse,
} from '@/shared/types/models';

export interface QueryInvoicesParams {
  status?: InvoiceStatus;
  date?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface PayInvoicePayload {
  method: PaymentMethod;
  amount: number;
}

export interface CancelInvoicePayload {
  reason: string;
  dropMedicines?: boolean;
}

export interface CancelInvoiceResponse {
  cancelledInvoice: Invoice;
  cancelReason: string;
  replacementInvoice: Invoice | null;
}

export async function getInvoices(
  params: QueryInvoicesParams = {},
): Promise<PaginatedMetaResponse<InvoiceListItem>> {
  const { data } = await http.get<PaginatedMetaResponse<InvoiceListItem>>('/invoices', {
    params,
  });
  return data;
}

export async function getInvoiceById(id: string): Promise<Invoice> {
  const { data } = await http.get<Invoice>(`/invoices/${id}`);
  return data;
}

export async function payInvoice(id: string, payload: PayInvoicePayload): Promise<Invoice> {
  const { data } = await http.post<Invoice>(`/invoices/${id}/pay`, payload);
  return data;
}

export async function cancelInvoice(
  id: string,
  payload: CancelInvoicePayload,
): Promise<CancelInvoiceResponse> {
  const { data } = await http.post<CancelInvoiceResponse>(`/invoices/${id}/cancel`, payload);
  return data;
}

export async function getRevenueReport(params?: {
  from?: string;
  to?: string;
}): Promise<RevenueReportResponse> {
  const { data } = await http.get<RevenueReportResponse>('/reports/revenue', { params });
  return data;
}
