import { http } from '@/shared/api/client';
import type { DispensePrescriptionResponse, InventoryAlertsResponse } from '@/shared/types/models';

export interface ImportInventoryItemPayload {
  medicineId: string;
  batchNo: string;
  expiryDate: string;
  quantity: number;
  importPrice: number;
}

export interface ImportInventoryPayload {
  supplier?: string;
  items: ImportInventoryItemPayload[];
}

export interface ImportedBatchSummary {
  medicineId: string;
  batchId: string;
  batchNo: string;
  expiryDate: string;
  quantityAdded: number;
  quantityRemaining: number;
  importPrice: number;
  mergedWithExisting: boolean;
}

export interface ImportInventoryResponse {
  supplier: string | null;
  importedCount: number;
  items: ImportedBatchSummary[];
}

export async function importInventory(
  payload: ImportInventoryPayload,
): Promise<ImportInventoryResponse> {
  const { data } = await http.post<ImportInventoryResponse>('/inventory/import', payload);
  return data;
}

export async function getInventoryAlerts(): Promise<InventoryAlertsResponse> {
  const { data } = await http.get<InventoryAlertsResponse>('/inventory/alerts');
  return data;
}

export async function dispensePrescription(
  prescriptionId: string,
): Promise<DispensePrescriptionResponse> {
  const { data } = await http.post<DispensePrescriptionResponse>(
    `/prescriptions/${prescriptionId}/dispense`,
  );
  return data;
}
