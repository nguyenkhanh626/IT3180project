import { http } from '@/shared/api/client';
import type { MedicalRecordDetail, PrescriptionDetail } from '@/shared/types/models';

export async function getMedicalRecordById(id: string): Promise<MedicalRecordDetail> {
  const { data } = await http.get<MedicalRecordDetail>(`/medical-records/${id}`);
  return data;
}

export async function getPrescriptionById(id: string): Promise<PrescriptionDetail> {
  const { data } = await http.get<PrescriptionDetail>(`/prescriptions/${id}`);
  return data;
}
