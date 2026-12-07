import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DataSource, EntityManager } from 'typeorm';
import { Gender, Role } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { User } from '../users/entities/user.entity';
import { LinkPatientDto } from './dto/link-patient.dto';
import { RegisterPatientDto } from './dto/register-patient.dto';
import { Patient } from './entities/patient.entity';
import { PatientsService } from './patients.service';

export interface RegisteredUserSummary {
  id: string;
  username: string;
  fullName: string;
  phone: string | null;
  role: Role;
  patientId: string;
}

export interface RegisterPatientResult {
  user: RegisteredUserSummary;
  patient: Patient;
  linkedExisting: boolean;
}

export interface LinkPatientResult {
  patient: Patient;
  linkedExisting: boolean;
}

@Injectable()
export class RegistrationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly patientsService: PatientsService,
  ) {}

  private normalizeDob(dob: string | Date): string {
    if (dob instanceof Date) {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(dob);
    }
    return String(dob).slice(0, 10);
  }

  private isPostgresUniqueViolation(err: unknown): boolean {
    if (!err || typeof err !== 'object') {
      return false;
    }
    const candidate = err as { code?: unknown; driverError?: { code?: unknown } };
    return candidate.driverError?.code === '23505' || candidate.code === '23505';
  }

  private async resolveOrLinkByRuleBr07(
    manager: EntityManager,
    userId: string,
    payload: {
      idCard: string;
      dob: string;
      fullName: string;
      gender: Gender;
      phone: string;
    },
  ): Promise<{ patient: Patient; linkedExisting: boolean }> {
    const patientRepo = manager.getRepository(Patient);
    const existingPatient = await patientRepo.findOne({
      where: { idCard: payload.idCard },
    });

    if (!existingPatient) {
      const created = await this.patientsService.create(
        {
          fullName: payload.fullName,
          dob: payload.dob,
          gender: payload.gender,
          idCard: payload.idCard,
          phone: payload.phone,
        },
        manager,
        userId,
      );
      return { patient: created, linkedExisting: false };
    }

    if (existingPatient.userId !== null && existingPatient.userId !== undefined) {
      throw AppError.conflict(
        ErrorCodes.PATIENT_ALREADY_LINKED,
        'Hồ sơ với CCCD này đã được liên kết với tài khoản khác',
      );
    }

    if (!existingPatient.dob || this.normalizeDob(existingPatient.dob) !== payload.dob) {
      throw AppError.conflict(
        ErrorCodes.PATIENT_DOB_MISMATCH,
        'CCCD đã tồn tại nhưng ngày sinh không khớp với hồ sơ',
      );
    }

    existingPatient.userId = userId;
    const updated = await patientRepo.save(existingPatient);
    return { patient: updated, linkedExisting: true };
  }

  async register(dto: RegisterPatientDto): Promise<RegisterPatientResult> {
    return this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const username = dto.username.trim();

      const existingUser = await userRepo.findOne({ where: { username } });
      if (existingUser) {
        throw AppError.conflict(ErrorCodes.USERNAME_TAKEN, 'Tên đăng nhập đã tồn tại');
      }

      const passwordHash = await bcrypt.hash(dto.password, 10);

      // Security: always hardcode Role.Patient regardless of any extra body fields.
      const userEntity = userRepo.create({
        username,
        passwordHash,
        fullName: dto.fullName,
        phone: dto.phone,
        role: Role.Patient,
        isActive: true,
      });

      let savedUser: User;
      try {
        savedUser = await userRepo.save(userEntity);
      } catch (err) {
        if (this.isPostgresUniqueViolation(err)) {
          throw AppError.conflict(ErrorCodes.USERNAME_TAKEN, 'Tên đăng nhập đã tồn tại');
        }
        throw err;
      }

      const { patient, linkedExisting } = await this.resolveOrLinkByRuleBr07(
        manager,
        savedUser.id,
        {
          idCard: dto.idCard,
          dob: dto.dob,
          fullName: dto.fullName,
          gender: dto.gender,
          phone: dto.phone,
        },
      );

      return {
        user: {
          id: savedUser.id,
          username: savedUser.username,
          fullName: savedUser.fullName,
          phone: savedUser.phone,
          role: savedUser.role,
          patientId: patient.id,
        },
        patient,
        linkedExisting,
      };
    });
  }

  async linkPatient(userId: string, dto: LinkPatientDto): Promise<LinkPatientResult> {
    return this.dataSource.transaction(async (manager) => {
      const patientRepo = manager.getRepository(Patient);
      const alreadyLinked = await patientRepo.findOne({ where: { userId } });
      if (alreadyLinked) {
        throw AppError.conflict(
          ErrorCodes.USER_ALREADY_LINKED,
          'Tài khoản này đã được liên kết với một hồ sơ bệnh nhân',
        );
      }

      const existingPatient = await patientRepo.findOne({
        where: { idCard: dto.idCard },
      });

      if (existingPatient) {
        if (existingPatient.userId !== null && existingPatient.userId !== undefined) {
          throw AppError.conflict(
            ErrorCodes.PATIENT_ALREADY_LINKED,
            'Hồ sơ với CCCD này đã được liên kết với tài khoản khác',
          );
        }

        if (!existingPatient.dob || this.normalizeDob(existingPatient.dob) !== dto.dob) {
          throw AppError.conflict(
            ErrorCodes.PATIENT_DOB_MISMATCH,
            'CCCD đã tồn tại nhưng ngày sinh không khớp với hồ sơ',
          );
        }

        existingPatient.userId = userId;
        const saved = await patientRepo.save(existingPatient);
        return { patient: saved, linkedExisting: true };
      }

      const userRepo = manager.getRepository(User);
      const user = await userRepo.findOne({ where: { id: userId } });
      if (!user) {
        throw AppError.notFound(
          ErrorCodes.RESOURCE_NOT_FOUND,
          'Không tìm thấy tài khoản người dùng',
        );
      }

      const created = await this.patientsService.create(
        {
          fullName: dto.fullName ?? user.fullName,
          dob: dto.dob,
          gender: dto.gender ?? Gender.Other,
          idCard: dto.idCard,
          phone: dto.phone ?? user.phone ?? '0000000000',
        },
        manager,
        userId,
      );

      return { patient: created, linkedExisting: false };
    });
  }
}
