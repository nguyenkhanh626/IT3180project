import { InvoiceStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';

export const ALLOWED_INVOICE_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  [InvoiceStatus.Issued]: [InvoiceStatus.Paid, InvoiceStatus.Cancelled],
  [InvoiceStatus.Paid]: [],
  [InvoiceStatus.Cancelled]: [],
};

export function assertInvoiceTransition(from: InvoiceStatus, to: InvoiceStatus): void {
  const allowed = ALLOWED_INVOICE_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw AppError.conflict(
      ErrorCodes.INVALID_TRANSITION,
      `Không thể chuyển trạng thái hóa đơn từ "${from}" sang "${to}"`,
    );
  }
}
