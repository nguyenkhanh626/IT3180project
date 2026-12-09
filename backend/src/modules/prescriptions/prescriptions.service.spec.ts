import { HttpStatus } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { MedicalRecordStatus, PrescriptionStatus, Role } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { AuthUser } from '../../common/types/auth-user.interface';
import { Doctor } from '../doctors/entities/doctor.entity';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { MedicinesService } from '../medicines/medicines.service';
import { PrescriptionDetail } from './entities/prescription-detail.entity';
import { Prescription } from './entities/prescription.entity';
import { PrescriptionsService } from './prescriptions.service';

describe('PrescriptionsService (TV4-03)', () => {
  let service: PrescriptionsService;
  let dataSource: { transaction: jest.Mock };
  let doctorRepo: { findOne: jest.Mock };
  let recordRepo: { findOne: jest.Mock };
  let medRepo: { find: jest.Mock };
  let presRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock; delete: jest.Mock };
  let detailRepo: { delete: jest.Mock; create: jest.Mock; save: jest.Mock; count: jest.Mock };
  let medicinesService: { getAvailableStock: jest.Mock };
  let mockManager: Partial<EntityManager>;

  const doctorUser: AuthUser = { id: 'user-doc-1', role: Role.Doctor };
  const doctorEntity = { id: 'doctor-1', userId: 'user-doc-1' } as Doctor;
  const openRecord = {
    id: 'record-1',
    appointmentId: 'appt-1',
    patientId: 'patient-1',
    doctorId: 'doctor-1',
    status: MedicalRecordStatus.InProgress,
  } as MedicalRecord;

  const med1 = {
    id: 'med-1',
    code: 'PARA500',
    name: 'Paracetamol 500mg',
    unit: 'viên',
    price: 2000,
    isActive: true,
  } as Medicine;

  const med2 = {
    id: 'med-2',
    code: 'AMOX500',
    name: 'Amoxicillin 500mg',
    unit: 'viên',
    price: 4500,
    isActive: true,
  } as Medicine;

  beforeEach(() => {
    doctorRepo = { findOne: jest.fn().mockResolvedValue(doctorEntity) };
    recordRepo = { findOne: jest.fn().mockResolvedValue(openRecord) };
    medRepo = { find: jest.fn() };
    presRepo = {
      findOne: jest.fn(),
      create: jest.fn((input: Partial<Prescription>) => input as Prescription),
      save: jest.fn(async (entity: Prescription) => ({
        ...entity,
        id: entity.id ?? 'pres-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    detailRepo = {
      delete: jest.fn().mockResolvedValue({ affected: 0 }),
      create: jest.fn((input: Partial<PrescriptionDetail>) => input as PrescriptionDetail),
      save: jest.fn(async (entities: PrescriptionDetail[]) =>
        entities.map((e, idx) => ({ ...e, id: `detail-${idx + 1}` })),
      ),
      count: jest.fn().mockResolvedValue(0),
    };
    medicinesService = {
      getAvailableStock: jest.fn(),
    };

    mockManager = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === Doctor) return doctorRepo as unknown as Repository<Doctor>;
        if (entity === MedicalRecord) return recordRepo as unknown as Repository<MedicalRecord>;
        if (entity === Medicine) return medRepo as unknown as Repository<Medicine>;
        if (entity === Prescription) return presRepo as unknown as Repository<Prescription>;
        if (entity === PrescriptionDetail) {
          return detailRepo as unknown as Repository<PrescriptionDetail>;
        }
        throw new Error('Unexpected repository');
      }) as unknown as EntityManager['getRepository'],
    };

    dataSource = {
      transaction: jest.fn(async (cb: (manager: EntityManager) => Promise<unknown>) =>
        cb(mockManager as EntityManager),
      ),
    };

    service = new PrescriptionsService(
      dataSource as unknown as DataSource,
      presRepo as unknown as Repository<Prescription>,
      detailRepo as unknown as Repository<PrescriptionDetail>,
      medicinesService as unknown as MedicinesService,
    );
  });

  it('tạo đơn draft mới, snapshot giá hiện tại (BR-15) và cảnh báo thuốc thiếu hàng nhưng vẫn lưu', async () => {
    presRepo.findOne.mockResolvedValue(null);
    medRepo.find.mockResolvedValue([med1, med2]);
    medicinesService.getAvailableStock.mockResolvedValue(
      new Map([
        ['med-1', 50],
        ['med-2', 5],
      ]),
    );

    const result = await service.upsertForMedicalRecord(
      'record-1',
      {
        note: 'Uống nhiều nước',
        items: [
          {
            medicineId: 'med-1',
            quantity: 10,
            dosage: '1 viên/lần',
            frequency: 'Ngày 2 lần',
            durationDays: 5,
            instruction: 'Sau ăn',
          },
          {
            medicineId: 'med-2',
            quantity: 15,
            dosage: '1 viên/lần',
            instruction: 'Sáng chiều',
          },
        ],
      },
      doctorUser,
    );

    expect(result.prescription.status).toBe(PrescriptionStatus.Draft);
    expect(result.prescription.items).toHaveLength(2);
    expect(result.prescription.items[0].unitPrice).toBe(2000);
    expect(result.prescription.items[1].unitPrice).toBe(4500);
    expect(result.prescription.items[0].usageNote).toBe('Ngày 2 lần · 5 ngày · Sau ăn');
    expect(result.warnings).toEqual([
      {
        medicineId: 'med-2',
        medicineName: 'Amoxicillin 500mg',
        available: 5,
        requested: 15,
      },
    ]);
    expect(medicinesService.getAvailableStock).toHaveBeenCalledWith(
      ['med-1', 'med-2'],
      mockManager,
    );
  });

  it('lưu lại nhiều lần sẽ xóa toàn bộ dòng cũ và thay bằng dòng mới, không sinh dòng trùng', async () => {
    const existingPres = {
      id: 'pres-existing',
      medicalRecordId: 'record-1',
      doctorId: 'doctor-1',
      status: PrescriptionStatus.Draft,
      note: null,
    } as Prescription;

    presRepo.findOne.mockResolvedValue(existingPres);
    medRepo.find.mockResolvedValue([med1]);
    medicinesService.getAvailableStock.mockResolvedValue(new Map([['med-1', 100]]));

    const result = await service.upsertForMedicalRecord(
      'record-1',
      { items: [{ medicineId: 'med-1', quantity: 6 }] },
      doctorUser,
    );

    expect(detailRepo.delete).toHaveBeenCalledWith({ prescriptionId: 'pres-existing' });
    expect(result.prescription.id).toBe('pres-existing');
    expect(result.prescription.items).toHaveLength(1);
    expect(result.warnings).toEqual([]);
  });

  it('từ chối khi kê trùng thuốc trong cùng một đơn', async () => {
    await expect(
      service.upsertForMedicalRecord(
        'record-1',
        {
          items: [
            { medicineId: 'med-1', quantity: 5 },
            { medicineId: 'med-1', quantity: 10 },
          ],
        },
        doctorUser,
      ),
    ).rejects.toMatchObject({
      httpStatus: HttpStatus.BAD_REQUEST,
      code: ErrorCodes.DUPLICATE_MEDICINE_IN_PRESCRIPTION,
    });
  });

  it('từ chối khi số lượng <= 0', async () => {
    await expect(
      service.upsertForMedicalRecord(
        'record-1',
        { items: [{ medicineId: 'med-1', quantity: 0 }] },
        doctorUser,
      ),
    ).rejects.toMatchObject({
      httpStatus: HttpStatus.BAD_REQUEST,
      code: ErrorCodes.VALIDATION_ERROR,
    });
  });

  it('trả về 409 RECORD_LOCKED khi bệnh án đã chốt', async () => {
    recordRepo.findOne.mockResolvedValue({
      ...openRecord,
      status: MedicalRecordStatus.Finalized,
    });

    await expect(
      service.upsertForMedicalRecord(
        'record-1',
        { items: [{ medicineId: 'med-1', quantity: 5 }] },
        doctorUser,
      ),
    ).rejects.toMatchObject({
      httpStatus: HttpStatus.CONFLICT,
      code: ErrorCodes.RECORD_LOCKED,
    });
  });

  it('trả về 403 khi bác sĩ khác kê đơn cho bệnh án', async () => {
    doctorRepo.findOne.mockResolvedValue({ id: 'doctor-2', userId: 'user-doc-2' } as Doctor);

    await expect(
      service.upsertForMedicalRecord(
        'record-1',
        { items: [{ medicineId: 'med-1', quantity: 5 }] },
        { id: 'user-doc-2', role: Role.Doctor },
      ),
    ).rejects.toMatchObject({
      httpStatus: HttpStatus.FORBIDDEN,
      code: ErrorCodes.FORBIDDEN,
    });
  });

  describe('finalizeForMedicalRecord (TV4-04)', () => {
    it('chuyển đơn có dòng thuốc từ draft -> issued và gắn issuedAt', async () => {
      const draftPres = {
        id: 'pres-1',
        medicalRecordId: 'record-1',
        status: PrescriptionStatus.Draft,
        issuedAt: null,
      } as Prescription;

      presRepo.findOne.mockResolvedValue(draftPres);
      detailRepo.count.mockResolvedValue(2);

      const finalized = await service.finalizeForMedicalRecord(
        'record-1',
        mockManager as EntityManager,
      );

      expect(finalized?.status).toBe(PrescriptionStatus.Issued);
      expect(finalized?.issuedAt).toBeInstanceOf(Date);
      expect(presRepo.delete).not.toHaveBeenCalled();
    });

    it('xóa đơn thuốc rỗng (0 dòng thuốc) khi chốt bệnh án', async () => {
      presRepo.findOne.mockResolvedValue({
        id: 'pres-empty',
        medicalRecordId: 'record-1',
        status: PrescriptionStatus.Draft,
      } as Prescription);
      detailRepo.count.mockResolvedValue(0);

      const finalized = await service.finalizeForMedicalRecord(
        'record-1',
        mockManager as EntityManager,
      );

      expect(finalized).toBeNull();
      expect(presRepo.delete).toHaveBeenCalledWith({ id: 'pres-empty' });
    });
  });
});
