import { ServiceType } from '@/shared/types/enums';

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
