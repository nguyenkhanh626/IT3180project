import { AuditAction, ServiceType } from '@/shared/types/enums';

/**
 * Cấu hình chung của frontend.
 */
export const APP_NAME = 'Hệ thống Quản lý Khám Chữa Bệnh';

/** Múi giờ nghiệp vụ thống nhất (đồng bộ với backend). */
export const TIMEZONE = 'Asia/Ho_Chi_Minh';

export const DATE_FORMAT = 'DD/MM/YYYY';
export const DATE_TIME_FORMAT = 'DD/MM/YYYY HH:mm';

/** Base URL của API, mặc định dùng Vite proxy với prefix /api. */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

/** Nhãn hiển thị loại dịch vụ (services.type). */
export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  [ServiceType.Consultation]: 'Khám bệnh',
  [ServiceType.Lab]: 'Xét nghiệm',
  [ServiceType.Imaging]: 'Chẩn đoán hình ảnh',
};

/** Nhãn hiển thị mã thao tác audit (audit_logs.action - TV1-13). */
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  [AuditAction.CreateRecord]: 'Tạo bệnh án',
  [AuditAction.UpdateRecord]: 'Cập nhật bệnh án',
  [AuditAction.FinalizeRecord]: 'Chốt bệnh án',
  [AuditAction.PayInvoice]: 'Thanh toán hóa đơn',
  [AuditAction.CancelInvoice]: 'Hủy hóa đơn',
  [AuditAction.DispensePrescription]: 'Phát thuốc',
  [AuditAction.ImportInventory]: 'Nhập kho',
  [AuditAction.ToggleUser]: 'Đổi trạng thái tài khoản',
};

/** Màu Tag Ant Design theo mã thao tác audit. */
export const AUDIT_ACTION_COLORS: Record<AuditAction, string> = {
  [AuditAction.CreateRecord]: 'blue',
  [AuditAction.UpdateRecord]: 'gold',
  [AuditAction.FinalizeRecord]: 'cyan',
  [AuditAction.PayInvoice]: 'green',
  [AuditAction.CancelInvoice]: 'red',
  [AuditAction.DispensePrescription]: 'purple',
  [AuditAction.ImportInventory]: 'geekblue',
  [AuditAction.ToggleUser]: 'magenta',
};

/** Nhãn hiển thị tên bảng bị tác động (audit_logs.entity). */
export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  users: 'Tài khoản',
  patients: 'Bệnh nhân',
  appointments: 'Lịch hẹn',
  medical_records: 'Bệnh án',
  prescriptions: 'Đơn thuốc',
  invoices: 'Hóa đơn',
  inventory_transactions: 'Giao dịch kho',
  medicines: 'Thuốc',
  services: 'Dịch vụ',
  specialties: 'Chuyên khoa',
};

/** Lựa chọn cho ô lọc "Đối tượng" của màn audit log. */
export const AUDIT_ENTITY_OPTIONS = Object.entries(AUDIT_ENTITY_LABELS).map(([value, label]) => ({
  value,
  label,
}));
