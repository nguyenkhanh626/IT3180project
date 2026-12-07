import { http } from '@/shared/api/client';
import type { Gender } from '@/shared/types/enums';
import type {
  PaginatedMetaResponse,
  Patient,
  PatientHistoryItem,
  UserProfile,
} from '@/shared/types/models';

export interface QueryPatientsParams {
  q?: string;
  page?: number;
  limit?: number;
}

export interface CreatePatientPayload {
  fullName: string;
  dob: string;
  gender: Gender;
  idCard: string;
  phone: string;
  address?: string;
  bloodType?: string;
  allergyNote?: string;
  insuranceCode?: string;
  insuranceRate?: number;
  insuranceExpiry?: string;
}

export type UpdatePatientPayload = Partial<CreatePatientPayload>;

export interface RegisterPatientPayload {
  username: string;
  password: string;
  fullName: string;
  dob: string;
  gender: Gender;
  idCard: string;
  phone: string;
}

export interface RegisterPatientResponse {
  user: UserProfile;
  patient: Patient;
  linkedExisting: boolean;
}

export interface LinkPatientPayload {
  idCard: string;
  dob: string;
  fullName?: string;
  gender?: Gender;
  phone?: string;
}

export interface LinkPatientResponse {
  patient: Patient;
  linkedExisting: boolean;
}

export async function getPatients(
  params: QueryPatientsParams = {},
): Promise<PaginatedMetaResponse<Patient>> {
  const { data } = await http.get<PaginatedMetaResponse<Patient>>('/patients', {
    params,
  });
  return data;
}

export async function getPatientById(id: string): Promise<Patient> {
  const { data } = await http.get<Patient>(`/patients/${id}`);
  return data;
}

export async function createPatient(payload: CreatePatientPayload): Promise<Patient> {
  const { data } = await http.post<Patient>('/patients', payload);
  return data;
}

export async function updatePatient(id: string, payload: UpdatePatientPayload): Promise<Patient> {
  const { data } = await http.patch<Patient>(`/patients/${id}`, payload);
  return data;
}

export async function registerPatient(
  payload: RegisterPatientPayload,
): Promise<RegisterPatientResponse> {
  const { data } = await http.post<RegisterPatientResponse>('/auth/register', payload);
  return data;
}

export async function linkPatient(payload: LinkPatientPayload): Promise<LinkPatientResponse> {
  const { data } = await http.post<LinkPatientResponse>('/patients/link', payload);
  return data;
}

export async function getPatientHistory(patientId: string): Promise<PatientHistoryItem[]> {
  const { data } = await http.get<PatientHistoryItem[]>(`/patients/${patientId}/history`);
  return data;
}
