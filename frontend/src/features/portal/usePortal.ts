import { useQuery } from '@tanstack/react-query';
import { getInvoiceById } from '@/shared/api/invoices.api';
import { getPatientHistory } from '@/shared/api/patients.api';
import { getMedicalRecordById, getPrescriptionById } from '@/shared/api/portal.api';

export const portalKeys = {
  history: (patientId: string) => ['portal', 'history', patientId] as const,
  medicalRecord: (id: string) => ['portal', 'medical-record', id] as const,
  prescription: (id: string) => ['portal', 'prescription', id] as const,
  invoice: (id: string) => ['portal', 'invoice', id] as const,
};

export function usePatientHistoryQuery(patientId?: string | null) {
  return useQuery({
    queryKey: portalKeys.history(patientId ?? ''),
    queryFn: () => getPatientHistory(patientId!),
    enabled: Boolean(patientId),
    retry: false,
  });
}

export function useMedicalRecordDetailQuery(id?: string | null) {
  return useQuery({
    queryKey: portalKeys.medicalRecord(id ?? ''),
    queryFn: () => getMedicalRecordById(id!),
    enabled: Boolean(id),
    retry: false,
  });
}

export function usePrescriptionDetailQuery(id?: string | null) {
  return useQuery({
    queryKey: portalKeys.prescription(id ?? ''),
    queryFn: () => getPrescriptionById(id!),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useInvoiceDetailForPortalQuery(id?: string | null) {
  return useQuery({
    queryKey: portalKeys.invoice(id ?? ''),
    queryFn: () => getInvoiceById(id!),
    enabled: Boolean(id),
    retry: false,
  });
}
