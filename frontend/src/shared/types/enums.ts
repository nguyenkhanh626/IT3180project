/**
 * Enum đồng bộ từ backend/src/common/enums/index.ts
 * Khi backend thêm/sửa enum, cập nhật lại file này để giữ nguyên giá trị.
 */
export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export enum SortOrder {
  Asc = 'ASC',
  Desc = 'DESC',
}

/** Vai trò người dùng (users.role). */
export enum Role {
  Admin = 'admin',
  Receptionist = 'receptionist',
  Doctor = 'doctor',
  Pharmacist = 'pharmacist',
  Patient = 'patient',
}

/** Giới tính bệnh nhân (patients.gender). */
export enum Gender {
  Male = 'male',
  Female = 'female',
  Other = 'other',
}

/** Nhóm máu (patients.blood_type). */
export enum BloodType {
  APositive = 'A+',
  ANegative = 'A-',
  BPositive = 'B+',
  BNegative = 'B-',
  ABPositive = 'AB+',
  ABNegative = 'AB-',
  OPositive = 'O+',
  ONegative = 'O-',
  Unknown = 'unknown',
}

/** Trạng thái lịch hẹn (appointments.status). */
export enum AppointmentStatus {
  Pending = 'pending',
  Confirmed = 'confirmed',
  CheckedIn = 'checked_in',
  InProgress = 'in_progress',
  Completed = 'completed',
  Cancelled = 'cancelled',
  NoShow = 'no_show',
}

/** Nguồn tạo lịch hẹn (appointments.source). */
export enum AppointmentSource {
  Online = 'online',
  WalkIn = 'walk_in',
}

/** Loại dịch vụ (services.type). */
export enum ServiceType {
  Consultation = 'consultation',
  Lab = 'lab',
  Imaging = 'imaging',
}

/** Trạng thái bệnh án (medical_records.status). */
export enum MedicalRecordStatus {
  InProgress = 'in_progress',
  Finalized = 'finalized',
}

/** Trạng thái chỉ định cận lâm sàng (service_orders.status). */
export enum ServiceOrderStatus {
  Ordered = 'ordered',
  Completed = 'completed',
  Cancelled = 'cancelled',
}

/** Trạng thái đơn thuốc (prescriptions.status). */
export enum PrescriptionStatus {
  Draft = 'draft',
  Issued = 'issued',
  Dispensed = 'dispensed',
  Cancelled = 'cancelled',
}

/** Trạng thái hóa đơn (invoices.status). */
export enum InvoiceStatus {
  Issued = 'issued',
  Paid = 'paid',
  Cancelled = 'cancelled',
}

/** Loại dòng hóa đơn (invoice_details.item_type). */
export enum InvoiceItemType {
  Consultation = 'consultation',
  Service = 'service',
  Medicine = 'medicine',
}

/** Phương thức thanh toán (invoices.payment_method). */
export enum PaymentMethod {
  Cash = 'cash',
  Transfer = 'transfer',
}

/** Loại giao dịch kho (inventory_transactions.type). */
export enum InventoryTransactionType {
  Import = 'import',
  Dispense = 'dispense',
  Adjust = 'adjust',
}

/** Loại chứng từ tham chiếu của giao dịch kho (inventory_transactions.reference_type). */
export enum InventoryReferenceType {
  Prescription = 'prescription',
  ServiceOrder = 'service_order',
  Invoice = 'invoice',
  Manual = 'manual',
}

/** Tỷ lệ BHYT chi trả, đơn vị phần trăm (patients.insurance_rate). */
export enum InsuranceRate {
  None = 0,
  Rate80 = 80,
  Rate95 = 95,
  Rate100 = 100,
}

/** Mã thao tác ghi audit log (audit_logs.action). */
export enum AuditAction {
  CreateRecord = 'CREATE_RECORD',
  UpdateRecord = 'UPDATE_RECORD',
  FinalizeRecord = 'FINALIZE_RECORD',
  PayInvoice = 'PAY_INVOICE',
  CancelInvoice = 'CANCEL_INVOICE',
  DispensePrescription = 'DISPENSE_PRESCRIPTION',
  ImportInventory = 'IMPORT_INVENTORY',
  ToggleUser = 'TOGGLE_USER',
}
