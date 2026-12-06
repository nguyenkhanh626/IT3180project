/**
 * Trang thai lich hen (cot appointments.status).
 * Cac chuyen trang thai hop le xem muc 3.4 tai lieu thiet ke.
 */
export enum AppointmentStatus {
  Pending = 'pending',
  Confirmed = 'confirmed',
  CheckedIn = 'checked_in',
  InProgress = 'in_progress',
  Completed = 'completed',
  Cancelled = 'cancelled',
  NoShow = 'no_show',
}

/**
 * Nguon tao lich hen (cot appointments.source).
 */
export enum AppointmentSource {
  Online = 'online',
  WalkIn = 'walk_in',
}
