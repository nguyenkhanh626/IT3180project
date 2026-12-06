import { Injectable } from '@nestjs/common';
import { Role } from '../enums';
import { AppError } from '../errors/app-error';
import { ErrorCodes } from '../errors/error-codes';
import { AuthUser } from '../types/auth-user.interface';

/**
 * Kiem tra quyen so huu du lieu ca nhan (BR-16, NFR-05).
 * Hien tai ap dung cho benh nhan: chi duoc xem ho so cua chinh minh.
 */
@Injectable()
export class OwnershipService {
  /**
   * Nem 403 neu nguoi dung la patient nhung patientId khac ho so da lien ket.
   * Cac vai tro khac khong bi chan o day; quyen chi tiet do @Roles tren endpoint quyet dinh.
   */
  assertPatientAccess(user: AuthUser, patientId: string): void {
    if (!user) {
      throw AppError.unauthorized(ErrorCodes.UNAUTHORIZED, 'Chua xac thuc.');
    }

    if (user.role !== Role.Patient) {
      return;
    }

    if (!user.patientId || user.patientId !== patientId) {
      throw AppError.forbidden(
        ErrorCodes.FORBIDDEN,
        'Ban khong co quyen truy cap du lieu cua benh nhan khac.',
      );
    }
  }
}
