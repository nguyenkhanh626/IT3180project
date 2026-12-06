import type {
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  Role,
} from './enums';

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

export interface InvoiceDetailItem {
  id: string;
  invoiceId: string;
  itemType: InvoiceItemType;
  refId: string | null;
  itemName: string;
  quantity: number;
  unitPrice: number;
  insuranceAmount: number;
  amount: number;
}

export interface InvoiceListItem {
  id: string;
  invoiceCode: string;
  appointmentId: string;
  status: InvoiceStatus;
  subtotal: number;
  insuranceAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  createdAt: string;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    phone: string | null;
  };
}

export interface Invoice {
  id: string;
  invoiceCode: string;
  appointmentId: string;
  status: InvoiceStatus;
  subtotal: number;
  insuranceAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  cashierId: string | null;
  createdAt: string;
  updatedAt?: string;
  details?: InvoiceDetailItem[];
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    dob: string | null;
    phone: string | null;
    address: string | null;
    insuranceCode: string | null;
    insuranceRate: number;
  };
  doctorName?: string | null;
  specialtyName?: string | null;
  cashierName?: string | null;
}

export interface RevenueByType {
  consultation: number;
  service: number;
  medicine: number;
}

export interface DailyRevenueItem {
  date: string;
  invoiceCount: number;
  subtotal: number;
  insuranceAmount: number;
  totalAmount: number;
  byType: RevenueByType;
}

export interface RevenueReportResponse {
  from: string;
  to: string;
  summary: {
    invoiceCount: number;
    subtotal: number;
    insuranceAmount: number;
    totalAmount: number;
    byType: RevenueByType;
  };
  daily: DailyRevenueItem[];
}
