import type {
  AuditAction,
  Gender,
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  Role,
  ServiceOrderStatus,
  ServiceType,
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

export interface PrescriptionDetailItem {
  id: string;
  medicineId: string;
  medicineCode?: string;
  medicineName: string;
  unit?: string;
  quantity: number;
  unitPrice?: number;
  dosage?: string | null;
  frequency?: string;
  durationDays?: number;
  usageNote?: string | null;
  instruction?: string | null;
  availableStock?: number;
}

export interface PrescriptionDetail {
  id: string;
  medicalRecordId: string;
  appointmentId?: string;
  patientId?: string;
  patientCode?: string;
  patientName?: string;
  doctorId?: string | null;
  doctorName?: string | null;
  status: string;
  isPaid?: boolean;
  invoiceStatus?: string | null;
  note?: string | null;
  issuedAt?: string | null;
  dispensedBy?: string | null;
  dispensedAt?: string | null;
  cancelReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
  items?: PrescriptionDetailItem[];
  details?: PrescriptionDetailItem[];
}

export interface PrescriptionListItem {
  id: string;
  medicalRecordId: string;
  appointmentId: string;
  status: string;
  isPaid?: boolean;
  invoiceStatus: string | null;
  note: string | null;
  issuedAt: string | null;
  dispensedAt: string | null;
  createdAt: string;
  itemCount: number;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    phone: string | null;
  };
  doctorName: string | null;
}

export interface Medicine {
  id: string;
  code: string;
  name: string;
  activeIngredient: string | null;
  unit: string;
  price: number;
  minStock: number;
  insuranceCovered: boolean;
  manufacturer: string | null;
  category: string | null;
  isActive: boolean;
  availableStock: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MedicineBatch {
  id: string;
  medicineId: string;
  batchNo: string;
  expiryDate: string;
  importPrice: number;
  quantityInitial: number;
  quantityRemaining: number;
  importedAt: string;
  updatedAt?: string;
}

export interface BatchAlertItem {
  batchId: string;
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  batchNo: string;
  expiryDate: string;
  quantityRemaining: number;
  daysRemaining: number;
}

export interface LowStockAlertItem {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  minStock: number;
  availableStock: number;
  deficit: number;
}

export interface InventoryAlertsResponse {
  nearExpiry: BatchAlertItem[];
  expired: BatchAlertItem[];
  lowStock: LowStockAlertItem[];
  summary: {
    nearExpiryCount: number;
    expiredCount: number;
    lowStockCount: number;
    totalAlerts: number;
  };
}

export interface DispensedBatchDetail {
  batchId: string;
  batchNo: string;
  expiryDate: string;
  qty: number;
}

export interface TopMedicineItem {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  totalQuantity: number;
  totalRevenue: number;
}

export interface TopMedicinesReportResponse {
  from: string;
  to: string;
  limit: number;
  items: TopMedicineItem[];
}

export interface DispensedMedicineSummary {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  requestedQuantity: number;
  batches: DispensedBatchDetail[];
}

export interface DispensePrescriptionResponse {
  prescriptionId: string;
  status: string;
  dispensedAt: string;
  items: DispensedMedicineSummary[];
}

export interface MedicalRecordPatientSummary {
  id: string;
  patientCode: string;
  fullName: string;
  dob: string | null;
  gender: Gender | string;
  phone: string | null;
  bloodType: string | null;
  allergyNote: string | null;
  insuranceCode: string | null;
  insuranceRate: number;
  insuranceExpiry: string | null;
}

export interface ServiceOrderItem {
  id: string;
  medicalRecordId: string;
  serviceId: string;
  serviceCode: string | null;
  serviceName: string | null;
  serviceType: ServiceType | null;
  unitPrice: number;
  status: ServiceOrderStatus;
  resultText: string | null;
  performedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MedicalRecordDetail {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  doctorName?: string | null;
  specialtyName?: string | null;
  temperature?: number | null;
  temperatureC?: number | null;
  bloodPressure?: string | null;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  heartRate?: number | null;
  respiratoryRate?: number | null;
  spo2?: number | null;
  height?: number | null;
  heightCm?: number | null;
  weight?: number | null;
  weightKg?: number | null;
  bmi?: number | null;
  symptoms?: string | null;
  medicalHistory?: string | null;
  icd10Code?: string | null;
  icd10Name?: string | null;
  diagnosisNote?: string | null;
  conclusion?: string | null;
  status: string;
  finalizedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  patient?: MedicalRecordPatientSummary | null;
  prescription?: PrescriptionDetail | null;
  serviceOrders?: ServiceOrderItem[];
}

export interface PrescriptionStockWarning {
  medicineId: string;
  medicineName: string;
  available: number;
  requested: number;
}

export interface UpsertPrescriptionResult {
  prescription: PrescriptionDetail;
  warnings: PrescriptionStockWarning[];
}

export interface FinalizeMedicalRecordResponse {
  medicalRecord: MedicalRecordDetail;
  invoice: {
    id: string;
    invoiceCode: string;
    appointmentId: string;
    status: InvoiceStatus;
    subtotal: number;
    insuranceAmount: number;
    totalAmount: number;
  };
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

/** Một dòng trong báo cáo top bệnh (reports/top-diseases - TV4-07). */
export interface TopDiseaseItem {
  icd10Code: string;
  icd10Name: string;
  count: number;
  percentage: number;
}

export interface TopDiseasesReportResponse {
  from: string;
  to: string;
  limit: number;
  totalCases: number;
  items: TopDiseaseItem[];
}

/** Chuyên khoa (specialties) trả về từ GET /specialties. */
export interface Specialty {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Dịch vụ trong bảng giá (services) trả về từ GET /services. */
export interface Service {
  id: string;
  code: string;
  name: string;
  type: ServiceType;
  specialtyId: string;
  specialtyName: string | null;
  price: number;
  insuranceCovered: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Mã bệnh ICD-10 rút gọn dùng cho ô tìm kiếm (GET /icd10?q=). */
export interface Icd10 {
  code: string;
  nameVi: string;
}

export interface CreateSpecialtyPayload {
  name: string;
  description?: string;
  isActive?: boolean;
}

export type UpdateSpecialtyPayload = Partial<CreateSpecialtyPayload>;

export interface CreateServicePayload {
  code: string;
  name: string;
  type: ServiceType;
  specialtyId: string;
  price: number;
  insuranceCovered?: boolean;
  isActive?: boolean;
}

export type UpdateServicePayload = Partial<CreateServicePayload>;

export interface ServiceListQuery {
  specialtyId?: string;
  type?: ServiceType;
  isActive?: boolean;
}

/** Người thực hiện thao tác trong audit log - chỉ gồm các trường an toàn của users. */
export interface AuditActor {
  id: string;
  username: string;
  fullName: string;
  role: Role;
}

/** Một bản ghi nhật ký thao tác (audit_logs) trả về từ GET /audit-logs (TV1-13). */
export interface AuditLogItem {
  id: string;
  action: AuditAction;
  entity: string;
  entityId: string | null;
  userId: string | null;
  actor: AuditActor | null;
  ip: string | null;
  createdAt: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}
