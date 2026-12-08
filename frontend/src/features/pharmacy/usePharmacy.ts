import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  dispensePrescription,
  getInventoryAlerts,
  importInventory,
  type ImportInventoryPayload,
} from '@/shared/api/inventory.api';
import {
  createMedicine,
  getMedicineBatches,
  getMedicineCategories,
  getMedicines,
  updateMedicine,
  type CreateMedicinePayload,
  type QueryMedicinesParams,
  type UpdateMedicinePayload,
} from '@/shared/api/medicines.api';
import {
  getPrescriptionById,
  getPrescriptions,
  type QueryPrescriptionsParams,
} from '@/shared/api/prescriptions.api';

export function useMedicinesQuery(params: QueryMedicinesParams) {
  return useQuery({
    queryKey: ['medicines', params],
    queryFn: () => getMedicines(params),
  });
}

export function useMedicineCategoriesQuery() {
  return useQuery({
    queryKey: ['medicine-categories'],
    queryFn: () => getMedicineCategories(),
  });
}

export function useMedicineBatchesQuery(medicineId: string | null) {
  return useQuery({
    queryKey: ['medicine-batches', medicineId],
    queryFn: () => getMedicineBatches(medicineId as string),
    enabled: Boolean(medicineId),
  });
}

export function useCreateMedicineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMedicinePayload) => createMedicine(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['medicine-categories'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-alerts'] });
    },
  });
}

export function useUpdateMedicineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateMedicinePayload }) =>
      updateMedicine(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['medicine-categories'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-alerts'] });
    },
  });
}

export function useImportInventoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ImportInventoryPayload) => importInventory(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['medicine-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-alerts'] });
    },
  });
}

export function useInventoryAlertsQuery() {
  return useQuery({
    queryKey: ['inventory-alerts'],
    queryFn: () => getInventoryAlerts(),
  });
}

export function usePrescriptionsQuery(params: QueryPrescriptionsParams) {
  return useQuery({
    queryKey: ['prescriptions', params],
    queryFn: () => getPrescriptions(params),
  });
}

export function usePrescriptionDetailQuery(id: string | null) {
  return useQuery({
    queryKey: ['prescription', id],
    queryFn: () => getPrescriptionById(id as string),
    enabled: Boolean(id),
  });
}

export function useDispensePrescriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (prescriptionId: string) => dispensePrescription(prescriptionId),
    onSuccess: (_data, prescriptionId) => {
      void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      void queryClient.invalidateQueries({ queryKey: ['prescription', prescriptionId] });
      void queryClient.invalidateQueries({ queryKey: ['medicines'] });
      void queryClient.invalidateQueries({ queryKey: ['medicine-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-alerts'] });
    },
  });
}
