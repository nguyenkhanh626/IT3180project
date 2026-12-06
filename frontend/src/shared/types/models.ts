import type { Gender, InvoiceStatus, Role } from './enums';

/** Thông tin người dùng trả về từ /auth/me và /auth/login. */
export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: Role;
  patientId: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: UserProfile;
}

export interface LoginPayload {
  username: string;
  password: string;
}

/** Tài khoản nhân viên trả về từ API quản trị /users (TV1-06). */
export interface AdminUser {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: Role;
}

export interface UpdateUserPayload {
  fullName?: string;
  email?: string | null;
  phone?: string | null;
  role?: Role;
  isActive?: boolean;
}

export interface ResetPasswordPayload {
  password: string;
}

export interface UserListQuery {
  page?: number;
  limit?: number;
  role?: Role;
  keyword?: string;
}

export interface PaginatedMetaResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface Patient {
  id: string;
  patientCode: string;
  userId: string | null;
  fullName: string;
  dob: string | null;
  gender: Gender;
  idCard: string | null;
  phone: string | null;
  address: string | null;
  bloodType: string | null;
  allergyNote: string | null;
  insuranceCode: string | null;
  insuranceRate: number;
  insuranceExpiry: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PatientHistoryItem {
  appointmentId: string;
  appointmentDate: string;
  doctorId: string;
  doctorName: string;
  specialtyId: string;
  specialtyName: string;
  icd10Code: string | null;
  icd10Name: string | null;
  conclusion: string | null;
  invoiceStatus: InvoiceStatus | null;
  invoiceTotalAmount: number | null;
  medicalRecordId: string | null;
  prescriptionId: string | null;
  invoiceId: string | null;
}
