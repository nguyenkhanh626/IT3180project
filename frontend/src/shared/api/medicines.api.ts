import { http } from '@/shared/api/client';
import type { Medicine, MedicineBatch, PaginatedMetaResponse } from '@/shared/types/models';

export interface QueryMedicinesParams {
  q?: string;
  category?: string;
  includeInactive?: boolean;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateMedicinePayload {
  code: string;
  name: string;
  activeIngredient?: string;
  unit: string;
  price: number;
  minStock?: number;
  insuranceCovered?: boolean;
  manufacturer?: string;
  category?: string;
}

export interface UpdateMedicinePayload extends Partial<CreateMedicinePayload> {
  isActive?: boolean;
}

export async function getMedicines(
  params: QueryMedicinesParams = {},
): Promise<PaginatedMetaResponse<Medicine>> {
  const { data } = await http.get<PaginatedMetaResponse<Medicine>>('/medicines', { params });
  return data;
}

export async function getMedicineCategories(): Promise<string[]> {
  const { data } = await http.get<string[]>('/medicines/categories');
  return data;
}

export async function createMedicine(payload: CreateMedicinePayload): Promise<Medicine> {
  const { data } = await http.post<Medicine>('/medicines', payload);
  return data;
}

export async function updateMedicine(
  id: string,
  payload: UpdateMedicinePayload,
): Promise<Medicine> {
  const { data } = await http.patch<Medicine>(`/medicines/${id}`, payload);
  return data;
}

export async function getMedicineBatches(medicineId: string): Promise<MedicineBatch[]> {
  const { data } = await http.get<MedicineBatch[]>(`/medicines/${medicineId}/batches`);
  return data;
}
