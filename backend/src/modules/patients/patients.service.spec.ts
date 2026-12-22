import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { Gender, InsuranceRate, InvoiceStatus, Role } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { AppError } from '../../common/errors/app-error';
import { CounterService } from '../../common/services/counter.service';
import { OwnershipService } from '../../common/services/ownership.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { getTodayVietnamDateString } from './dto/validators/is-not-future-date.validator';
import { Patient } from './entities/patient.entity';
import { PatientsService } from './patients.service';

describe('PatientsService & CreatePatientDto', () => {
  const validDtoPayload = {
    fullName: 'Nguyễn Văn An',
    dob: '1995-05-20',
    gender: Gender.Male,
    idCard: '001095012345',
    phone: '0912345678',
    insuranceCode: 'DN4010123456789',
    insuranceRate: InsuranceRate.Rate80,
    insuranceExpiry: '2027-12-31',
  };

  function createMockRepo() {
    return {
      create: jest.fn((data: Partial<Patient>) => ({ ...data })),
      save: jest.fn(async (entity: Partial<Patient>) => ({
        id: 'patient-uuid-1',
        ...entity,
      })),
      findOne: jest.fn(),
      merge: jest.fn((entity: Patient, updates: Partial<Patient>) => ({
        ...entity,
        ...updates,
      })),
      createQueryBuilder: jest.fn(),
    };
  }

  function setupService() {
    const patientRepo = createMockRepo();
    const counterService = {
      next: jest.fn().mockResolvedValue(1),
    } as unknown as jest.Mocked<CounterService>;
    const ownershipService = new OwnershipService();
    const dataSource = {
      query: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<DataSource>;
    const service = new PatientsService(
      patientRepo as never,
      counterService,
      ownershipService,
      dataSource,
    );
    return { service, patientRepo, counterService, ownershipService, dataSource };
  }

  describe('create', () => {
    it('generates patient_code in BN-YYYYMMDD-XXXX format via CounterService', async () => {
      const { service, counterService, patientRepo } = setupService();
      counterService.next.mockResolvedValueOnce(42);
      const todayCompact = getTodayVietnamDateString().replace(/-/g, '');

      const result = await service.create(validDtoPayload);

      expect(counterService.next).toHaveBeenCalledWith(
        'patient_code',
        expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        undefined,
      );
      expect(patientRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          patientCode: `BN-${todayCompact}-0042`,
          idCard: '001095012345',
          insuranceRate: InsuranceRate.Rate80,
        }),
      );
      expect(result.patientCode).toBe(`BN-${todayCompact}-0042`);
    });

    it('throws 409 AppError when Postgres returns unique violation 23505', async () => {
      const { service, patientRepo } = setupService();
      patientRepo.save.mockRejectedValueOnce({ driverError: { code: '23505' } });

      await expect(service.create(validDtoPayload)).rejects.toMatchObject({
        code: ErrorCodes.DUPLICATE_ID_CARD,
        httpStatus: HttpStatus.CONFLICT,
      });
    });
  });

  describe('update', () => {
    it('throws 404 when patient does not exist', async () => {
      const { service, patientRepo } = setupService();
      patientRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.update('missing-id', { phone: '0987654321' })).rejects.toMatchObject({
        code: ErrorCodes.PATIENT_NOT_FOUND,
        httpStatus: HttpStatus.NOT_FOUND,
      });
    });

    it('throws 409 on duplicate idCard during update', async () => {
      const { service, patientRepo } = setupService();
      patientRepo.findOne.mockResolvedValueOnce({
        id: 'p-1',
        idCard: '001095012345',
      });
      patientRepo.save.mockRejectedValueOnce({ code: '23505' });

      await expect(service.update('p-1', { idCard: '001095099999' })).rejects.toMatchObject({
        code: ErrorCodes.DUPLICATE_ID_CARD,
        httpStatus: HttpStatus.CONFLICT,
      });
    });
  });

  describe('findAll', () => {
    it('applies unaccent ILIKE filter and pagination metadata', async () => {
      const { service, patientRepo } = setupService();
      const qb = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest
          .fn()
          .mockResolvedValue([[{ id: 'p-1', fullName: 'Nguyễn Văn An' }], 1]),
      };
      patientRepo.createQueryBuilder.mockReturnValueOnce(qb);

      const res = await service.findAll({
        q: 'nguyen van',
        page: 2,
        limit: 10,
        skip: 10,
      });

      expect(qb.where).toHaveBeenCalledWith(
        expect.stringContaining('unaccent(p.full_name) ILIKE unaccent(:qLike)'),
        { qLike: '%nguyen van%' },
      );
      expect(qb.skip).toHaveBeenCalledWith(10);
      expect(qb.take).toHaveBeenCalledWith(10);
      expect(res.meta).toEqual({ total: 1, page: 2, limit: 10, totalPages: 1 });
    });

    it('trims query and escapes ILIKE wildcards', async () => {
      const { service, patientRepo } = setupService();
      const qb = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      patientRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.findAll({ q: '  50%_test\\x  ', page: 1, limit: 20, skip: 0 });

      expect(qb.where).toHaveBeenCalledWith(expect.stringContaining("ESCAPE '\\'"), {
        qLike: '%50\\%\\_test\\\\x%',
      });
    });

    it('skips where clause when query is whitespace-only', async () => {
      const { service, patientRepo } = setupService();
      const qb = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };
      patientRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.findAll({ q: '   ', page: 1, limit: 20, skip: 0 });

      expect(qb.where).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('throws 403 when PATIENT accesses another patient record', async () => {
      const { service, patientRepo } = setupService();

      await expect(
        service.findOne('patient-B', {
          id: 'user-A',
          role: Role.Patient,
          patientId: 'patient-A',
        }),
      ).rejects.toMatchObject({
        code: ErrorCodes.FORBIDDEN,
        httpStatus: HttpStatus.FORBIDDEN,
      });
      expect(patientRepo.findOne).not.toHaveBeenCalled();
    });

    it('allows PATIENT to read own record and RECEPTIONIST/DOCTOR to read any', async () => {
      const { service, patientRepo } = setupService();
      patientRepo.findOne.mockResolvedValue({ id: 'patient-A' });

      const own = await service.findOne('patient-A', {
        id: 'user-A',
        role: Role.Patient,
        patientId: 'patient-A',
      });
      const byDoctor = await service.findOne('patient-A', {
        id: 'doc-1',
        role: Role.Doctor,
      });

      expect(own.id).toBe('patient-A');
      expect(byDoctor.id).toBe('patient-A');
    });
  });

  describe('TV2 shared exports: findByUserId & findOrCreate', () => {
    it('findByUserId returns patient or null', async () => {
      const { service, patientRepo } = setupService();
      patientRepo.findOne.mockResolvedValueOnce({ id: 'p-1', userId: 'u-1' });
      patientRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.findByUserId('u-1')).resolves.toMatchObject({
        id: 'p-1',
      });
      await expect(service.findByUserId('u-missing')).resolves.toBeNull();
    });

    it('findOrCreate returns existing patient by idCard without inserting', async () => {
      const { service, patientRepo, counterService } = setupService();
      patientRepo.findOne.mockResolvedValueOnce({
        id: 'existing-p',
        idCard: '001095012345',
      });

      const res = await service.findOrCreate(validDtoPayload);

      expect(res.id).toBe('existing-p');
      expect(counterService.next).not.toHaveBeenCalled();
      expect(patientRepo.save).not.toHaveBeenCalled();
    });

    it('findOrCreate creates a new patient using provided EntityManager', async () => {
      const { service, counterService } = setupService();
      const txRepo = createMockRepo();
      txRepo.findOne.mockResolvedValueOnce(null);
      const mockManager = {
        getRepository: jest.fn().mockReturnValue(txRepo),
      } as unknown as EntityManager;

      const res = await service.findOrCreate(validDtoPayload, mockManager);

      expect(mockManager.getRepository).toHaveBeenCalledWith(Patient);
      expect(counterService.next).toHaveBeenCalledWith(
        'patient_code',
        expect.any(String),
        mockManager,
      );
      expect(txRepo.save).toHaveBeenCalledTimes(1);
      expect(res.id).toBe('patient-uuid-1');
    });
  });

  describe('CreatePatientDto validation', () => {
    it('accepts valid payload', async () => {
      const dto = plainToInstance(CreatePatientDto, validDtoPayload);
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('rejects invalid CCCD, phone, future dob, and invalid insuranceRate', async () => {
      const dto = plainToInstance(CreatePatientDto, {
        ...validDtoPayload,
        idCard: '12345',
        phone: '09123',
        dob: '2099-01-01',
        insuranceRate: 50,
      });
      const errors = await validate(dto);
      const errorProps = errors.map((e) => e.property);

      expect(errorProps).toEqual(
        expect.arrayContaining(['idCard', 'phone', 'dob', 'insuranceRate']),
      );
    });

    it('rejects impossible calendar dates like 2026-02-30', async () => {
      const dto = plainToInstance(CreatePatientDto, {
        ...validDtoPayload,
        dob: '2026-02-30',
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('dob');
    });

    it('trims padded fullName, idCard, phone and rejects whitespace-only fullName', async () => {
      const trimmedDto = plainToInstance(CreatePatientDto, {
        ...validDtoPayload,
        fullName: '  Nguyễn Văn An  ',
        idCard: ' 001095012345 ',
        phone: ' 0912345678 ',
      });
      expect(await validate(trimmedDto)).toHaveLength(0);
      expect(trimmedDto.fullName).toBe('Nguyễn Văn An');
      expect(trimmedDto.idCard).toBe('001095012345');
      expect(trimmedDto.phone).toBe('0912345678');

      const blankNameDto = plainToInstance(CreatePatientDto, {
        ...validDtoPayload,
        fullName: '   ',
      });
      const errors = await validate(blankNameDto);
      expect(errors.map((e) => e.property)).toContain('fullName');
    });
  });

  describe('getHistory', () => {
    it('throws 403 FORBIDDEN when PATIENT queries another patient history', async () => {
      const { service, dataSource } = setupService();

      await expect(
        service.getHistory('patient-B', {
          id: 'user-A',
          role: Role.Patient,
          patientId: 'patient-A',
        }),
      ).rejects.toMatchObject({
        code: ErrorCodes.FORBIDDEN,
        httpStatus: HttpStatus.FORBIDDEN,
      });
      expect(dataSource.query).not.toHaveBeenCalled();
    });

    it('returns mapped completed visits for owner patient or doctor', async () => {
      const { service, patientRepo, dataSource } = setupService();
      patientRepo.findOne.mockResolvedValueOnce({ id: 'patient-A' });
      dataSource.query.mockResolvedValueOnce([
        {
          appointmentId: 'appt-1',
          appointmentDate: '2026-11-30',
          doctorId: 'doc-1',
          doctorName: 'BS. Trần Minh',
          specialtyId: 'spec-1',
          specialtyName: 'Nội tổng quát',
          icd10Code: 'J06.9',
          icd10Name: 'Nhiễm trùng đường hô hấp trên cấp',
          conclusion: 'Nghỉ ngơi và uống thuốc đủ liều',
          invoiceStatus: InvoiceStatus.Paid,
          invoiceTotalAmount: '150000',
          medicalRecordId: 'mr-1',
          prescriptionId: 'pr-1',
          invoiceId: 'inv-1',
        },
      ]);

      const result = await service.getHistory('patient-A', {
        id: 'user-A',
        role: Role.Patient,
        patientId: 'patient-A',
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        appointmentId: 'appt-1',
        appointmentDate: '2026-11-30',
        doctorId: 'doc-1',
        doctorName: 'BS. Trần Minh',
        specialtyId: 'spec-1',
        specialtyName: 'Nội tổng quát',
        icd10Code: 'J06.9',
        icd10Name: 'Nhiễm trùng đường hô hấp trên cấp',
        conclusion: 'Nghỉ ngơi và uống thuốc đủ liều',
        invoiceStatus: InvoiceStatus.Paid,
        invoiceTotalAmount: 150000,
        medicalRecordId: 'mr-1',
        prescriptionId: 'pr-1',
        invoiceId: 'inv-1',
      });
    });

    it('throws AppError instance when patient missing', async () => {
      const { service, patientRepo } = setupService();
      patientRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.getHistory('patient-missing', {
          id: 'doc-1',
          role: Role.Doctor,
        }),
      ).rejects.toBeInstanceOf(AppError);
    });
  });
});
