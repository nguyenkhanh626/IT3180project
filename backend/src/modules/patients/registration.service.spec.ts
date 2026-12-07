import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { Gender, Role } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { User } from '../users/entities/user.entity';
import { LinkPatientDto } from './dto/link-patient.dto';
import { RegisterPatientDto } from './dto/register-patient.dto';
import { Patient } from './entities/patient.entity';
import { PatientsService } from './patients.service';
import { RegistrationService } from './registration.service';

describe('RegistrationService (BR-07 & security)', () => {
  const validRegisterPayload: RegisterPatientDto = {
    username: 'nguyenvanan',
    password: 'Password@123',
    fullName: 'Nguyễn Văn An',
    dob: '1995-05-20',
    gender: Gender.Male,
    idCard: '001095012345',
    phone: '0912345678',
  };

  function setupRegistration() {
    const userRepo = {
      findOne: jest.fn(),
      create: jest.fn((data: Partial<User>) => ({ ...data })),
      save: jest.fn(async (entity: Partial<User>) => ({
        id: 'user-uuid-1',
        ...entity,
      })),
    };

    const patientRepo = {
      findOne: jest.fn(),
      save: jest.fn(async (entity: Partial<Patient>) => ({ ...entity })),
    };

    const manager = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === User) return userRepo;
        if (entity === Patient) return patientRepo;
        throw new Error(`Unexpected repository requested: ${String(entity)}`);
      }),
    } as unknown as EntityManager;

    const dataSource = {
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<unknown>) => cb(manager)),
    } as unknown as DataSource;

    const patientsService = {
      create: jest.fn(
        async (dto: Partial<Patient>, _m?: EntityManager, userId?: string | null) => ({
          id: 'patient-uuid-new',
          patientCode: 'BN-20261130-0001',
          userId: userId ?? null,
          ...dto,
        }),
      ),
    } as unknown as jest.Mocked<PatientsService>;

    const service = new RegistrationService(dataSource, patientsService);

    return { service, dataSource, manager, userRepo, patientRepo, patientsService };
  }

  describe('POST /api/auth/register — 4 branches of BR-07', () => {
    it('Branch 1: creates new user (bcrypt cost 10) and new patient when idCard does not exist', async () => {
      const { service, userRepo, patientRepo, patientsService, manager } = setupRegistration();
      userRepo.findOne.mockResolvedValueOnce(null);
      patientRepo.findOne.mockResolvedValueOnce(null);

      const res = await service.register(validRegisterPayload);

      expect(userRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'nguyenvanan',
          role: Role.Patient,
          isActive: true,
        }),
      );
      const savedArg = userRepo.create.mock.calls[0][0] as Partial<User>;
      expect(savedArg.passwordHash).toMatch(/^\$2[aby]\$10\$/);
      await expect(bcrypt.compare('Password@123', savedArg.passwordHash!)).resolves.toBe(true);

      expect(patientsService.create).toHaveBeenCalledWith(
        {
          fullName: 'Nguyễn Văn An',
          dob: '1995-05-20',
          gender: Gender.Male,
          idCard: '001095012345',
          phone: '0912345678',
        },
        manager,
        'user-uuid-1',
      );
      expect(res.linkedExisting).toBe(false);
      expect(res.user.role).toBe(Role.Patient);
      expect(res.user.patientId).toBe('patient-uuid-new');
      expect((res.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
    });

    it('Branch 2: links userId to existing unlinked patient when idCard & dob match', async () => {
      const { service, userRepo, patientRepo, patientsService } = setupRegistration();
      userRepo.findOne.mockResolvedValueOnce(null);
      patientRepo.findOne.mockResolvedValueOnce({
        id: 'patient-existing-1',
        idCard: '001095012345',
        dob: '1995-05-20',
        userId: null,
      });

      const res = await service.register(validRegisterPayload);

      expect(patientsService.create).not.toHaveBeenCalled();
      expect(patientRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'patient-existing-1',
          userId: 'user-uuid-1',
        }),
      );
      expect(res.linkedExisting).toBe(true);
      expect(res.patient.id).toBe('patient-existing-1');
    });

    it('Branch 3: throws 409 PATIENT_DOB_MISMATCH when idCard exists but dob mismatches', async () => {
      const { service, userRepo, patientRepo, patientsService } = setupRegistration();
      userRepo.findOne.mockResolvedValueOnce(null);
      patientRepo.findOne.mockResolvedValueOnce({
        id: 'patient-existing-1',
        idCard: '001095012345',
        dob: '1990-01-01',
        userId: null,
      });

      await expect(service.register(validRegisterPayload)).rejects.toMatchObject({
        code: ErrorCodes.PATIENT_DOB_MISMATCH,
        httpStatus: HttpStatus.CONFLICT,
      });
      expect(patientsService.create).not.toHaveBeenCalled();
      expect(patientRepo.save).not.toHaveBeenCalled();
    });

    it('Branch 4: throws 409 PATIENT_ALREADY_LINKED when existing patient already has userId', async () => {
      const { service, userRepo, patientRepo, patientsService } = setupRegistration();
      userRepo.findOne.mockResolvedValueOnce(null);
      patientRepo.findOne.mockResolvedValueOnce({
        id: 'patient-existing-1',
        idCard: '001095012345',
        dob: '1995-05-20',
        userId: 'other-user-uuid',
      });

      await expect(service.register(validRegisterPayload)).rejects.toMatchObject({
        code: ErrorCodes.PATIENT_ALREADY_LINKED,
        httpStatus: HttpStatus.CONFLICT,
      });
      expect(patientsService.create).not.toHaveBeenCalled();
      expect(patientRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('Security & duplicate username', () => {
    it('ignores role: "admin" in request body and always creates Role.Patient', async () => {
      const { service, userRepo, patientRepo } = setupRegistration();
      userRepo.findOne.mockResolvedValueOnce(null);
      patientRepo.findOne.mockResolvedValueOnce(null);

      const maliciousPayload = {
        ...validRegisterPayload,
        role: 'admin',
      } as unknown as RegisterPatientDto;

      const res = await service.register(maliciousPayload);

      expect(userRepo.create).toHaveBeenCalledWith(expect.objectContaining({ role: Role.Patient }));
      expect(res.user.role).toBe(Role.Patient);
    });

    it('throws 409 USERNAME_TAKEN when username is already taken', async () => {
      const { service, userRepo } = setupRegistration();
      userRepo.findOne.mockResolvedValueOnce({ id: 'existing-u', username: 'nguyenvanan' });

      await expect(service.register(validRegisterPayload)).rejects.toMatchObject({
        code: ErrorCodes.USERNAME_TAKEN,
        httpStatus: HttpStatus.CONFLICT,
      });
    });
  });

  describe('POST /api/patients/link (BR-07)', () => {
    const linkDto: LinkPatientDto = {
      idCard: '001095012345',
      dob: '1995-05-20',
    };

    it('throws 409 USER_ALREADY_LINKED if current user already has a patient profile', async () => {
      const { service, patientRepo } = setupRegistration();
      patientRepo.findOne.mockResolvedValueOnce({ id: 'already-linked-p', userId: 'u-1' });

      await expect(service.linkPatient('u-1', linkDto)).rejects.toMatchObject({
        code: ErrorCodes.USER_ALREADY_LINKED,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('links existing unlinked patient when idCard and dob match', async () => {
      const { service, patientRepo } = setupRegistration();
      patientRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 'p-1',
        idCard: '001095012345',
        dob: '1995-05-20',
        userId: null,
      });

      const res = await service.linkPatient('u-1', linkDto);

      expect(res.linkedExisting).toBe(true);
      expect(patientRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'p-1', userId: 'u-1' }),
      );
    });

    it('throws 409 PATIENT_DOB_MISMATCH when dob mismatches during link', async () => {
      const { service, patientRepo } = setupRegistration();
      patientRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 'p-1',
        idCard: '001095012345',
        dob: '1991-03-15',
        userId: null,
      });

      await expect(service.linkPatient('u-1', linkDto)).rejects.toMatchObject({
        code: ErrorCodes.PATIENT_DOB_MISMATCH,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('throws 409 PATIENT_ALREADY_LINKED when target patient is linked to another user', async () => {
      const { service, patientRepo } = setupRegistration();
      patientRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 'p-1',
        idCard: '001095012345',
        dob: '1995-05-20',
        userId: 'u-other',
      });

      await expect(service.linkPatient('u-1', linkDto)).rejects.toMatchObject({
        code: ErrorCodes.PATIENT_ALREADY_LINKED,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('creates a new patient profile from user info when idCard is not found', async () => {
      const { service, patientRepo, userRepo, patientsService, manager } = setupRegistration();
      patientRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
      userRepo.findOne.mockResolvedValueOnce({
        id: 'u-1',
        fullName: 'Trần Thị Bình',
        phone: '0988776655',
      });

      const res = await service.linkPatient('u-1', linkDto);

      expect(patientsService.create).toHaveBeenCalledWith(
        {
          fullName: 'Trần Thị Bình',
          dob: '1995-05-20',
          gender: Gender.Other,
          idCard: '001095012345',
          phone: '0988776655',
        },
        manager,
        'u-1',
      );
      expect(res.linkedExisting).toBe(false);
    });
  });

  describe('RegisterPatientDto & LinkPatientDto validation', () => {
    it('rejects short password, invalid idCard, invalid phone, and future dob', async () => {
      const dto = plainToInstance(RegisterPatientDto, {
        ...validRegisterPayload,
        password: '123',
        idCard: '123',
        phone: '090',
        dob: '2099-12-31',
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toEqual(
        expect.arrayContaining(['password', 'idCard', 'phone', 'dob']),
      );
    });

    it('accepts valid LinkPatientDto', async () => {
      const dto = plainToInstance(LinkPatientDto, {
        idCard: '001095012345',
        dob: '1995-05-20',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });
  });
});
