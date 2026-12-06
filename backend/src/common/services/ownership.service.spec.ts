import { HttpStatus } from '@nestjs/common';
import { Role } from '../enums';
import { AppError } from '../errors/app-error';
import { ErrorCodes } from '../errors/error-codes';
import { AuthUser } from '../types/auth-user.interface';
import { OwnershipService } from './ownership.service';

describe('OwnershipService', () => {
  const service = new OwnershipService();

  const patientUser = (patientId?: string): AuthUser => ({
    id: 'user-1',
    role: Role.Patient,
    patientId,
  });

  it('cho phep patient truy cap dung ho so cua minh', () => {
    expect(() => service.assertPatientAccess(patientUser('patient-1'), 'patient-1')).not.toThrow();
  });

  it('nem 403 khi patient truy cap ho so cua nguoi khac', () => {
    try {
      service.assertPatientAccess(patientUser('patient-1'), 'patient-2');
      throw new Error('Phai nem AppError');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.code).toBe(ErrorCodes.FORBIDDEN);
      expect(appError.httpStatus).toBe(HttpStatus.FORBIDDEN);
    }
  });

  it('nem 403 khi patient chua lien ket ho so', () => {
    expect(() => service.assertPatientAccess(patientUser(undefined), 'patient-1')).toThrow(
      AppError,
    );
  });

  it('khong chan cac vai tro khong phai patient', () => {
    const roles = [Role.Admin, Role.Doctor, Role.Receptionist, Role.Pharmacist];

    for (const role of roles) {
      expect(() => service.assertPatientAccess({ id: 'user-1', role }, 'patient-1')).not.toThrow();
    }
  });

  it('nem 401 khi khong co nguoi dung', () => {
    try {
      service.assertPatientAccess(undefined as unknown as AuthUser, 'patient-1');
      throw new Error('Phai nem AppError');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).httpStatus).toBe(HttpStatus.UNAUTHORIZED);
    }
  });
});
