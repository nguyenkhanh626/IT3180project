import { http } from './client';
import type {
  CreateServicePayload,
  CreateSpecialtyPayload,
  Icd10,
  Service,
  ServiceListQuery,
  Specialty,
  UpdateServicePayload,
  UpdateSpecialtyPayload,
} from '@/shared/types/models';

/** Danh mục chuyên khoa - GET /specialties (công khai). */
export async function fetchSpecialties(params?: { isActive?: boolean }): Promise<Specialty[]> {
  const { data } = await http.get<Specialty[]>('/specialties', { params });
  return data;
}

export async function createSpecialty(payload: CreateSpecialtyPayload): Promise<Specialty> {
  const { data } = await http.post<Specialty>('/specialties', payload);
  return data;
}

export async function updateSpecialty(
  id: string,
  payload: UpdateSpecialtyPayload,
): Promise<Specialty> {
  const { data } = await http.patch<Specialty>(`/specialties/${id}`, payload);
  return data;
}

/** Bảng giá dịch vụ - GET /services (công khai, lọc theo chuyên khoa / loại). */
export async function fetchServices(query?: ServiceListQuery): Promise<Service[]> {
  const { data } = await http.get<Service[]>('/services', { params: query });
  return data;
}

export async function createService(payload: CreateServicePayload): Promise<Service> {
  const { data } = await http.post<Service>('/services', payload);
  return data;
}

export async function updateService(id: string, payload: UpdateServicePayload): Promise<Service> {
  const { data } = await http.patch<Service>(`/services/${id}`, payload);
  return data;
}

/** Tìm mã ICD-10 theo mã hoặc tên không dấu - GET /icd10?q= (tối đa 20 kết quả). */
export async function searchIcd10(q: string): Promise<Icd10[]> {
  const { data } = await http.get<Icd10[]>('/icd10', { params: { q } });
  return data;
}
