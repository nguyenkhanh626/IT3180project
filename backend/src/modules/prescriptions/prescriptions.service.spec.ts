import { HttpStatus } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { InvoiceStatus, MedicalRecordStatus, PrescriptionStatus, Role } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { OwnershipService } from '../../common/services/ownership.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { Doctor } from '../doctors/entities/doctor.entity';
import { InvoicesService } from '../invoices/invoices.service';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { MedicinesService } from '../medicines/medicines.service';
import { PrescriptionDetail } from './entities/prescription-detail.entity';
import { Prescription } from './entities/prescription.entity';
import { PrescriptionsService } from './prescriptions.service';

describe('PrescriptionsService (TV4-03, TV4-04, TV4-05)', () => {
  let service: PrescriptionsService;
  let dataSource: { transaction: jest.Mock; query: jest.Mock };
  let doctorRepo: { findOne: jest.Mock };
  let recordRepo: { findOne: jest.Mock };
  let medRepo: { find: jest.Mock };
  let presRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock; delete: jest.Mock };
  let detailRepo: { delete: jest.Mock; create: jest.Mock; save: jest.Mock; count: jest.Mock };
  let medicinesService: { getAvailableStock: jest.Mock };
  let invoicesService: { isPaid: jest.Mock };
  let ownershipService: OwnershipService;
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
      getAvailableStock: jest.fn().mockResolvedValue(new Map()),
    };
    invoicesService = {
      isPaid: jest.fn().mockResolvedValue(false),
    };
    ownershipService = new OwnershipService();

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
      query: jest.fn().mockResolvedValue([]),
    };

    service = new PrescriptionsService(
      dataSource as unknown as DataSource,
      presRepo as unknown as Repository<Prescription>,
      detailRepo as unknown as Repository<PrescriptionDetail>,
      medicinesService as unknown as MedicinesService,
      invoicesService as unknown as InvoicesService,
      ownershipService,
    );
  });

  describe('upsertForMedicalRecord (TV4-03)', () => {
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
      expect(result.prescription.items[0].unitPrice).toBe(2000);
      expect(result.warnings).toEqual([
        {
          medicineId: 'med-2',
          medicineName: 'Amoxicillin 500mg',
          available: 5,
          requested: 15,
        },
      ]);
    });

    it('lưu lại nhiều lần không sinh dòng trùng', async () => {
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
      expect(result.prescription.items).toHaveLength(1);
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
  });

  describe('finalizeForMedicalRecord (TV4-04)', () => {
    it('chuyển đơn có dòng thuốc từ draft -> issued', async () => {
      presRepo.findOne.mockResolvedValue({
        id: 'pres-1',
        medicalRecordId: 'record-1',
        status: PrescriptionStatus.Draft,
        issuedAt: null,
      } as Prescription);
      detailRepo.count.mockResolvedValue(2);

      const finalized = await service.finalizeForMedicalRecord(
        'record-1',
        mockManager as EntityManager,
      );

      expect(finalized?.status).toBe(PrescriptionStatus.Issued);
      expect(finalized?.issuedAt).toBeInstanceOf(Date);
    });

    it('xóa đơn thuốc rỗng khi chốt bệnh án', async () => {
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

  describe('findAll, findOne, markDispensed, cancel (TV4-05)', () => {
    it('findAll trả danh sách đơn thuốc kèm thông tin bệnh nhân, bác sĩ, số dòng và isPaid', async () => {
      dataSource.query.mockResolvedValueOnce([{ total: 1 }]).mockResolvedValueOnce([
        {
          id: 'pres-1',
          medicalRecordId: 'record-1',
          appointmentId: 'appt-1',
          status: PrescriptionStatus.Issued,
          note: null,
          issuedAt: new Date('2026-12-09T09:00:00Z'),
          dispensedAt: null,
          createdAt: new Date('2026-12-09T08:50:00Z'),
          itemCount: 3,
          patientId: 'patient-1',
          patientCode: 'BN-20261209-0001',
          patientFullName: 'Nguyễn Văn A',
          patientPhone: '0901234567',
          doctorName: 'BS. Trần Văn B',
          latestInvoiceStatus: InvoiceStatus.Issued,
        },
      ]);
      invoicesService.isPaid.mockResolvedValue(true);

      const res = await service.findAll({
        status: PrescriptionStatus.Issued,
        date: '2026-12-09',
        page: 1,
        limit: 20,
      });

      expect(invoicesService.isPaid).toHaveBeenCalledWith('appt-1');
      expect(res.meta.total).toBe(1);
      expect(res.data[0].isPaid).toBe(true);
      expect(res.data[0].invoiceStatus).toBe(InvoiceStatus.Paid);
      expect(res.data[0].itemCount).toBe(3);
      expect(res.data[0].patient.patientCode).toBe('BN-20261209-0001');
    });

    it('findOne trả chi tiết đơn thuốc kèm tên thuốc, đơn vị, tồn kho và kiểm tra quyền sở hữu BN', async () => {
      dataSource.query
        .mockResolvedValueOnce([
          {
            id: 'pres-1',
            medicalRecordId: 'record-1',
            appointmentId: 'appt-1',
            patientId: 'patient-1',
            patientCode: 'BN-20261209-0001',
            patientName: 'Nguyễn Văn A',
            doctorId: 'doctor-1',
            doctorName: 'BS. Trần Văn B',
            status: PrescriptionStatus.Issued,
            note: 'Uống sau ăn',
            issuedAt: new Date(),
            dispensedBy: null,
            dispensedAt: null,
            cancelReason: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            latestInvoiceStatus: InvoiceStatus.Paid,
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'item-1',
            medicineId: 'med-1',
            medicineCode: 'PARA500',
            medicineName: 'Paracetamol 500mg',
            unit: 'viên',
            quantity: 10,
            unitPrice: 2000,
            dosage: '1 viên/lần',
            usageNote: 'Ngày 2 lần',
          },
        ]);
      medicinesService.getAvailableStock.mockResolvedValue(new Map([['med-1', 40]]));
      invoicesService.isPaid.mockResolvedValue(true);

      const detail = await service.findOne('pres-1', {
        id: 'user-pharm-1',
        role: Role.Pharmacist,
      });

      expect(detail.isPaid).toBe(true);
      expect(detail.items[0].medicineName).toBe('Paracetamol 500mg');
      expect(detail.items[0].unit).toBe('viên');
      expect(detail.items[0].availableStock).toBe(40);
    });

    it('findOne trả về 403 khi bệnh nhân xem đơn thuốc của bệnh nhân khác', async () => {
      dataSource.query.mockResolvedValueOnce([
        {
          id: 'pres-1',
          patientId: 'patient-1',
          appointmentId: 'appt-1',
        },
      ]);

      await expect(
        service.findOne('pres-1', {
          id: 'user-patient-2',
          role: Role.Patient,
          patientId: 'patient-2',
        }),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.FORBIDDEN,
        code: ErrorCodes.FORBIDDEN,
      });
    });

    it('markDispensed chuyển trạng thái issued -> dispensed và lưu pharmacistId', async () => {
      presRepo.findOne.mockResolvedValue({
        id: 'pres-1',
        status: PrescriptionStatus.Issued,
      } as Prescription);

      const dispensed = await service.markDispensed(
        'pres-1',
        'pharm-1',
        mockManager as EntityManager,
      );

      expect(dispensed.status).toBe(PrescriptionStatus.Dispensed);
      expect(dispensed.dispensedBy).toBe('pharm-1');
      expect(dispensed.dispensedAt).toBeInstanceOf(Date);
    });

    it('markDispensed trả về 409 nếu đơn không ở trạng thái issued', async () => {
      presRepo.findOne.mockResolvedValue({
        id: 'pres-1',
        status: PrescriptionStatus.Draft,
      } as Prescription);

      await expect(
        service.markDispensed('pres-1', 'pharm-1', mockManager as EntityManager),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.INVALID_TRANSITION,
      });
    });

    it('cancel chuyển trạng thái issued -> cancelled và lưu lý do', async () => {
      presRepo.findOne.mockResolvedValue({
        id: 'pres-1',
        status: PrescriptionStatus.Issued,
      } as Prescription);

      const cancelled = await service.cancel(
        'pres-1',
        mockManager as EntityManager,
        'BN không mua thuốc tại quầy',
      );

      expect(cancelled.status).toBe(PrescriptionStatus.Cancelled);
      expect(cancelled.cancelReason).toBe('BN không mua thuốc tại quầy');
    });

    it('cancel trả về 409 nếu đơn đã phát thuốc (dispensed)', async () => {
      presRepo.findOne.mockResolvedValue({
        id: 'pres-1',
        status: PrescriptionStatus.Dispensed,
      } as Prescription);

      await expect(
        service.cancel('pres-1', mockManager as EntityManager, 'Hủy'),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.INVALID_TRANSITION,
      });
    });
  });
});
