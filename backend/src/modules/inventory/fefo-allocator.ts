import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';

export interface FefoBatchInput {
  id: string;
  expiryDate: Date | string;
  quantityRemaining: number;
  importedAt: Date | string;
}

export interface FefoAllocationItem {
  batchId: string;
  qty: number;
}

const VN_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Chuẩn hóa Date hoặc chuỗi YYYY-MM-DD về chuỗi ngày YYYY-MM-DD theo múi giờ Asia/Ho_Chi_Minh.
 */
export function toDateOnlyString(input: Date | string): string {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw AppError.badRequest(ErrorCodes.VALIDATION_ERROR, 'Ngày không hợp lệ');
    }
    return VN_DATE_FORMATTER.format(input);
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      throw AppError.badRequest(
        ErrorCodes.VALIDATION_ERROR,
        `Định dạng ngày không hợp lệ: "${input}"`,
      );
    }
    const datePart = trimmed.slice(0, 10);
    const [yearStr, monthStr, dayStr] = datePart.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) {
      throw AppError.badRequest(ErrorCodes.VALIDATION_ERROR, `Ngày lịch không hợp lệ: "${input}"`);
    }
    return datePart;
  }

  throw AppError.badRequest(ErrorCodes.VALIDATION_ERROR, 'Ngày phải là Date hoặc chuỗi YYYY-MM-DD');
}

function toTimestampMs(input: Date | string): number {
  const date = input instanceof Date ? input : new Date(input);
  const time = date.getTime();
  if (Number.isNaN(time)) {
    throw AppError.badRequest(ErrorCodes.VALIDATION_ERROR, 'Thời gian importedAt không hợp lệ');
  }
  return time;
}

/**
 * Thuật toán thuần phân bổ xuất kho theo FEFO (BR-11):
 * - Bỏ qua lô đã hết hạn (expiryDate < today) hoặc hết hàng (quantityRemaining <= 0).
 * - Lô có expiryDate === today vẫn được phép xuất.
 * - Sắp xếp tăng dần theo expiryDate, nếu bằng nhau thì ưu tiên importedAt sớm hơn.
 * - Nếu tổng tồn khả dụng không đủ, ném AppError(INSUFFICIENT_STOCK) kèm số còn thiếu.
 */
export function allocateFefo(
  batches: FefoBatchInput[],
  requestedQty: number,
  today: Date | string,
): FefoAllocationItem[] {
  if (!Number.isInteger(requestedQty) || requestedQty <= 0) {
    throw AppError.badRequest(
      ErrorCodes.VALIDATION_ERROR,
      'Số lượng yêu cầu cấp phát phải là số nguyên dương',
    );
  }

  const todayStr = toDateOnlyString(today);

  const eligibleBatches = batches
    .filter((batch) => batch.quantityRemaining > 0)
    .map((batch) => ({
      id: batch.id,
      expiryDateStr: toDateOnlyString(batch.expiryDate),
      quantityRemaining: batch.quantityRemaining,
      importedAtMs: toTimestampMs(batch.importedAt),
    }))
    .filter((batch) => batch.expiryDateStr >= todayStr)
    .sort((a, b) => {
      const expiryCompare = a.expiryDateStr.localeCompare(b.expiryDateStr);
      if (expiryCompare !== 0) {
        return expiryCompare;
      }
      return a.importedAtMs - b.importedAtMs;
    });

  let remainingToAllocate = requestedQty;
  const allocations: FefoAllocationItem[] = [];

  for (const batch of eligibleBatches) {
    if (remainingToAllocate === 0) {
      break;
    }
    const take = Math.min(remainingToAllocate, batch.quantityRemaining);
    allocations.push({ batchId: batch.id, qty: take });
    remainingToAllocate -= take;
  }

  if (remainingToAllocate > 0) {
    throw AppError.conflict(
      ErrorCodes.INSUFFICIENT_STOCK,
      `Không đủ tồn kho khả dụng để cấp phát (thiếu ${remainingToAllocate})`,
    );
  }

  return allocations;
}
