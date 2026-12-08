import { toDateOnlyString } from './fefo-allocator';

export const NEAR_EXPIRY_THRESHOLD_DAYS = 90;

export type BatchExpiryAlertStatus = 'expired' | 'near_expiry' | 'ok';

export interface BatchExpiryClassification {
  status: BatchExpiryAlertStatus;
  daysRemaining: number;
}

function toUtcEpochDays(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * Phân loại hạn dùng lô thuốc theo BR-12:
 * - expiryDate < today -> 'expired' (đã hết hạn)
 * - 0 <= (expiryDate - today) < 90 ngày -> 'near_expiry' (cận date, gồm cả hết hạn đúng hôm nay)
 * - >= 90 ngày -> 'ok'
 */
export function classifyBatchExpiry(
  expiryDate: Date | string,
  today: Date | string,
): BatchExpiryClassification {
  const expiryStr = toDateOnlyString(expiryDate);
  const todayStr = toDateOnlyString(today);
  const daysRemaining = toUtcEpochDays(expiryStr) - toUtcEpochDays(todayStr);

  if (daysRemaining < 0) {
    return { status: 'expired', daysRemaining };
  }
  if (daysRemaining < NEAR_EXPIRY_THRESHOLD_DAYS) {
    return { status: 'near_expiry', daysRemaining };
  }
  return { status: 'ok', daysRemaining };
}
