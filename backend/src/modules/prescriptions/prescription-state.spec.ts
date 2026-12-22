import { HttpStatus } from '@nestjs/common';
import { PrescriptionStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { assertPrescriptionTransition } from './prescription-state';

describe('prescription-state (TV4)', () => {
  const ALLOWED_CASES: Array<[PrescriptionStatus, PrescriptionStatus]> = [
    [PrescriptionStatus.Draft, PrescriptionStatus.Issued],
    [PrescriptionStatus.Issued, PrescriptionStatus.Dispensed],
    [PrescriptionStatus.Issued, PrescriptionStatus.Cancelled],
  ];

  const ALL_STATUSES = Object.values(PrescriptionStatus);
  const FORBIDDEN_CASES: Array<[PrescriptionStatus, PrescriptionStatus]> = [];

  for (const from of ALL_STATUSES) {
    for (const to of ALL_STATUSES) {
      const isAllowed = ALLOWED_CASES.some(([aFrom, aTo]) => aFrom === from && aTo === to);
      if (!isAllowed) {
        FORBIDDEN_CASES.push([from, to]);
      }
    }
  }

  it.each(ALLOWED_CASES)('cho phép chuyển trạng thái hợp lệ từ "%s" sang "%s"', (from, to) => {
    expect(() => assertPrescriptionTransition(from, to)).not.toThrow();
  });

  it.each(FORBIDDEN_CASES)(
    'ném 409 INVALID_TRANSITION khi chuyển trạng thái cấm từ "%s" sang "%s"',
    (from, to) => {
      let thrown: unknown;
      try {
        assertPrescriptionTransition(from, to);
      } catch (error) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(AppError);
      expect(thrown).toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.INVALID_TRANSITION,
      });
      expect((thrown as AppError).message).toContain(from);
      expect((thrown as AppError).message).toContain(to);
    },
  );

  it('ném 409 INVALID_TRANSITION khi trạng thái nguồn không nằm trong danh sách hợp lệ', () => {
    const unknownStatus = 'unknown_status' as PrescriptionStatus;

    expect(() => assertPrescriptionTransition(unknownStatus, PrescriptionStatus.Issued)).toThrow(
      AppError,
    );
    try {
      assertPrescriptionTransition(unknownStatus, PrescriptionStatus.Issued);
    } catch (error) {
      expect(error).toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.INVALID_TRANSITION,
      });
    }
  });
});
