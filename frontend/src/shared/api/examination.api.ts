import { http } from '@/shared/api/client';
import type {
  FinalizeMedicalRecordResponse,
  MedicalRecordDetail,
  ServiceOrderItem,
  UpsertPrescriptionResult,
} from '@/shared/types/models';

export interface UpdateMedicalRecordPayload {
  heightCm?: number | null;
  weightKg?: number | null;
  temperatureC?: number | null;
  heartRate?: number | null;
  respiratoryRate?: number | null;
  bloodPressure?: string | null;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  spo2?: number | null;
  symptoms?: string | null;
  medicalHistory?: string | null;
  icd10Code?: string | null;
  diagnosisNote?: string | null;
  conclusion?: string | null;
}

export interface UpsertPrescriptionItemPayload {
  medicineId: string;
  quantity: number;
  dosage?: string | null;
  frequency?: string | null;
  durationDays?: number | null;
  instruction?: string | null;
  usageNote?: string | null;
}

export interface UpsertPrescriptionPayload {
  note?: string | null;
  items: UpsertPrescriptionItemPayload[];
}

export async function startExamination(appointmentId: string): Promise<MedicalRecordDetail> {
  const { data } = await http.post<MedicalRecordDetail>('/medical-records', { appointmentId });
  return data;
}

export async function getMedicalRecord(id: string): Promise<MedicalRecordDetail> {
  const { data } = await http.get<MedicalRecordDetail>(`/medical-records/${id}`);
  return data;
}

export async function updateMedicalRecord(
  id: string,
  payload: UpdateMedicalRecordPayload,
): Promise<MedicalRecordDetail> {
  const { data } = await http.patch<MedicalRecordDetail>(`/medical-records/${id}`, payload);
  return data;
}

export async function upsertPrescription(
  medicalRecordId: string,
  payload: UpsertPrescriptionPayload,
): Promise<UpsertPrescriptionResult> {
  const { data } = await http.put<UpsertPrescriptionResult>(
    `/medical-records/${medicalRecordId}/prescription`,
    payload,
  );
  return data;
}

export async function finalizeMedicalRecord(id: string): Promise<FinalizeMedicalRecordResponse> {
  const { data } = await http.post<FinalizeMedicalRecordResponse>(
    `/medical-records/${id}/finalize`,
  );
  return data;
}

export async function createServiceOrders(
  medicalRecordId: string,
  serviceIds: string[],
): Promise<ServiceOrderItem[]> {
  const { data } = await http.post<ServiceOrderItem[]>(
    `/medical-records/${medicalRecordId}/service-orders`,
    { serviceIds },
  );
  return data;
}

export async function updateServiceOrderResult(
  serviceOrderId: string,
  resultText: string,
): Promise<ServiceOrderItem> {
  const { data } = await http.patch<ServiceOrderItem>(`/service-orders/${serviceOrderId}/result`, {
    resultText,
  });
  return data;
}

export async function cancelServiceOrder(serviceOrderId: string): Promise<ServiceOrderItem> {
  const { data } = await http.patch<ServiceOrderItem>(`/service-orders/${serviceOrderId}/cancel`);
  return data;
}
