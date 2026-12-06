import { Role } from '@/shared/types/enums';

export interface NavItem {
  path: string;
  label: string;
}

/** Menu điều hướng theo vai trò - dùng chung cho layout và chuyển hướng mặc định. */
export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  [Role.Admin]: [
    { path: '/dashboard', label: 'Tổng quan' },
    { path: '/admin', label: 'Quản trị người dùng' },
  ],
  [Role.Receptionist]: [
    { path: '/reception', label: 'Hàng chờ tiếp đón' },
    { path: '/patients', label: 'Hồ sơ bệnh nhân' },
    { path: '/billing', label: 'Viện phí' },
  ],
  [Role.Doctor]: [
    { path: '/doctor/queue', label: 'Danh sách chờ khám' },
    { path: '/doctor/examination', label: 'Phiếu khám bệnh' },
  ],
  [Role.Pharmacist]: [
    { path: '/pharmacy/dispense', label: 'Đơn chờ phát' },
    { path: '/pharmacy/inventory', label: 'Kho thuốc' },
  ],
  [Role.Patient]: [
    { path: '/booking', label: 'Đặt lịch khám' },
    { path: '/my-appointments', label: 'Lịch hẹn của tôi' },
    { path: '/my-history', label: 'Lịch sử khám' },
  ],
};

export const ROLE_LABELS: Record<Role, string> = {
  [Role.Admin]: 'Quản trị',
  [Role.Receptionist]: 'Lễ tân',
  [Role.Doctor]: 'Bác sĩ',
  [Role.Pharmacist]: 'Dược sĩ',
  [Role.Patient]: 'Bệnh nhân',
};

export function defaultPathForRole(role: Role): string {
  return NAV_BY_ROLE[role][0]?.path ?? '/login';
}
