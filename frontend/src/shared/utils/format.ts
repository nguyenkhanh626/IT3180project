import dayjs from 'dayjs';
import { DATE_FORMAT, DATE_TIME_FORMAT } from '@/shared/constants';

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

/** Định dạng tiền VND, ví dụ 1500000 -> 1.500.000 ₫ */
export function formatCurrency(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '-';
  }
  return currencyFormatter.format(value);
}

export function formatDate(value?: string | Date | null): string {
  if (!value) {
    return '-';
  }
  return dayjs(value).format(DATE_FORMAT);
}

export function formatDateTime(value?: string | Date | null): string {
  if (!value) {
    return '-';
  }
  return dayjs(value).format(DATE_TIME_FORMAT);
}
