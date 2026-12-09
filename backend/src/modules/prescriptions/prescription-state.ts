import { PrescriptionStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';

/**
 * State machine Đơn thuốc (mục 3.4 thiet-ke.md):
 * - draft -> issued (chốt bệnh án)
 * - issued -> dispensed (dược sĩ phát thuốc)
 * - issued -> cancelled (lễ tân hủy hóa đơn bỏ thuốc)
 */
const ALLOWED_TRANSITIONS: Record<PrescriptionStatus, PrescriptionStatus[]> = {
  [PrescriptionStatus.Draft]: [PrescriptionStatus.Issued],
  [PrescriptionStatus.Issued]: [PrescriptionStatus.Dispensed, PrescriptionStatus.Cancelled],
  [PrescriptionStatus.Dispensed]: [],
  [PrescriptionStatus.Cancelled]: [],
};

export function assertPrescriptionTransition(
  from: PrescriptionStatus,
  to: PrescriptionStatus,
): void {
  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw AppError.conflict(
      ErrorCodes.INVALID_TRANSITION,
      `Không thể chuyển trạng thái đơn thuốc từ "${from}" sang "${to}".`,
    );
  }
}
