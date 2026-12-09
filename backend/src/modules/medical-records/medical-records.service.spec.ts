import { HttpStatus } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  AppointmentStatus,
  MedicalRecordStatus,
  PrescriptionStatus,
  Role,
} from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { OwnershipService } from '../../common/services/ownership.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AppointmentsService } from '../appointments/appointments.service';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Icd10 } from '../catalog/entities/icd10.entity';
import { Doctor } from '../doctors/entities/doctor.entity';
import { MedicalRecord } from './entities/medical-record.entity';
import { MedicalRecordsService } from './medical-records.service';

describe('MedicalRecordsService (TV4-01 & TV4-02)', () => {
  let service: MedicalRecordsService;
  let dataSource: { transaction: jest.Mock; query: jest.Mock };
  let doctorRepo: { findOne: jest.Mock };
  let recordRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let icd10Repo: { findOne: jest.Mock };
  let appointmentsService: { markInProgress: jest.Mock };
  let ownershipService: OwnershipService;
  let mockManager: Partial<EntityManager>;

  const doctorUser: AuthUser = { id: 'user-doc-1', role: Role.Doctor };
  const doctorEntity = { id: 'doctor-1', userId: 'user-doc-1' } as Doctor;

  beforeEach(() => {
    doctorRepo = { findOne: jest.fn() };
    recordRepo = {
      findOne: jest.fn(),
      create: jest.fn((input: Partial<MedicalRecord>) => input as MedicalRecord),
      save: jest.fn(async (entity: MedicalRecord) => ({
        ...entity,
        id: entity.id ?? 'record-1',
      })),
    };
    icd10Repo = { findOne: jest.fn() };
    appointmentsService = {
      markInProgress: jest.fn(),
    };
    ownershipService = new OwnershipService();

    mockManager = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === Doctor) return doctorRepo as unknown as Repository<Doctor>;
        if (entity === MedicalRecord) return recordRepo as unknown as Repository<MedicalRecord>;
        throw new Error('Unexpected repository');
      }) as unknown as EntityManager['getRepository'],
    };

    dataSource = {
      transaction: jest.fn(async (cb: (manager: EntityManager) => Promise<unknown>) =>
        cb(mockManager as EntityManager),
      ),
      query: jest.fn().mockResolvedValue([]),
    };

    service = new MedicalRecordsService(
      dataSource as unknown as DataSource,
      recordRepo as unknown as Repository<MedicalRecord>,
      doctorRepo as unknown as Repository<Doctor>,
      icd10Repo as unknown as Repository<Icd10>,
      appointmentsService as unknown as AppointmentsService,
      ownershipService,
    );
  });

  describe('startExamination (TV4-01)', () => {
    it('tạo bệnh án mới và gọi markInProgress trong cùng transaction', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue(null);
      appointmentsService.markInProgress.mockResolvedValue({
        id: 'appt-1',
        patientId: 'patient-1',
        doctorId: 'doctor-1',
        status: AppointmentStatus.InProgress,
      } as Appointment);

      const result = await service.startExamination({ appointmentId: 'appt-1' }, doctorUser);

      expect(appointmentsService.markInProgress).toHaveBeenCalledWith(
        'appt-1',
        'doctor-1',
        mockManager,
      );
      expect(result.id).toBe('record-1');
      expect(result.status).toBe(MedicalRecordStatus.InProgress);
    });

    it('trả về luôn bệnh án đã có nếu đúng bác sĩ bấm Tiếp tục khám', async () => {
      const existingRecord = {
        id: 'record-existing',
        appointmentId: 'appt-1',
        patientId: 'patient-1',
        doctorId: 'doctor-1',
        status: MedicalRecordStatus.InProgress,
      } as MedicalRecord;

      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue(existingRecord);

      const result = await service.startExamination({ appointmentId: 'appt-1' }, doctorUser);

      expect(result).toBe(existingRecord);
      expect(appointmentsService.markInProgress).not.toHaveBeenCalled();
    });

    it('trả về 403 nếu bác sĩ khác bấm bắt đầu khám', async () => {
      doctorRepo.findOne.mockResolvedValue({ id: 'doctor-2', userId: 'user-doc-2' } as Doctor);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-existing',
        appointmentId: 'appt-1',
        doctorId: 'doctor-1',
      } as MedicalRecord);

      await expect(
        service.startExamination(
          { appointmentId: 'appt-1' },
          { id: 'user-doc-2', role: Role.Doctor },
        ),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.FORBIDDEN,
        code: ErrorCodes.FORBIDDEN,
      });
    });

    it('trả về 409 nếu lịch hẹn chưa check-in', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue(null);
      appointmentsService.markInProgress.mockRejectedValue(
        new AppError(
          'INVALID_APPOINTMENT_STATUS',
          'Chỉ có thể chuyển sang đang khám khi lịch hẹn ở trạng thái checked_in',
          HttpStatus.BAD_REQUEST,
        ),
      );

      await expect(
        service.startExamination({ appointmentId: 'appt-1' }, doctorUser),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.INVALID_TRANSITION,
      });
    });
  });

  describe('update (TV4-02)', () => {
    it('cập nhật sinh hiệu, parse huyết áp, kiểm tra ICD-10 và tự tính BMI', async () => {
      const record = {
        id: 'record-1',
        appointmentId: 'appt-1',
        patientId: 'patient-1',
        doctorId: 'doctor-1',
        status: MedicalRecordStatus.InProgress,
        heightCm: null,
        weightKg: null,
        bmi: null,
      } as unknown as MedicalRecord;

      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      icd10Repo.findOne.mockResolvedValue({ code: 'J06.9', nameVi: 'Viêm đường hô hấp trên cấp' });
      recordRepo.findOne.mockResolvedValueOnce(record).mockResolvedValueOnce({
        ...record,
        heightCm: 170,
        weightKg: 65,
        bmi: 22.5,
        temperatureC: 37.2,
        heartRate: 80,
        systolicBp: 120,
        diastolicBp: 80,
        icd10Code: 'J06.9',
        icd10: { code: 'J06.9', nameVi: 'Viêm đường hô hấp trên cấp' },
      });

      const updated = await service.update(
        'record-1',
        {
          heightCm: 170,
          weightKg: 65,
          temperatureC: 37.2,
          heartRate: 80,
          bloodPressure: '120/80',
          icd10Code: 'J06.9',
          symptoms: 'Ho, sốt nhẹ',
        },
        doctorUser,
      );

      expect(record.bmi).toBe(22.5);
      expect(record.systolicBp).toBe(120);
      expect(record.diastolicBp).toBe(80);
      expect(updated.bmi).toBe(22.5);
      expect(updated.bloodPressure).toBe('120/80');
      expect(updated.icd10Name).toBe('Viêm đường hô hấp trên cấp');
    });

    it('trả về 409 RECORD_LOCKED khi sửa bệnh án đã chốt (BR-08)', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        doctorId: 'doctor-1',
        status: MedicalRecordStatus.Finalized,
      } as MedicalRecord);

      await expect(
        service.update('record-1', { conclusion: 'Sửa sau chốt' }, doctorUser),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.RECORD_LOCKED,
      });
    });

    it('trả về 403 khi bác sĩ khác cố sửa bệnh án (BR-16)', async () => {
      doctorRepo.findOne.mockResolvedValue({ id: 'doctor-2', userId: 'user-doc-2' } as Doctor);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        doctorId: 'doctor-1',
        status: MedicalRecordStatus.InProgress,
      } as MedicalRecord);

      await expect(
        service.update(
          'record-1',
          { symptoms: 'Sửa trái phép' },
          { id: 'user-doc-2', role: Role.Doctor },
        ),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.FORBIDDEN,
        code: ErrorCodes.FORBIDDEN,
      });
    });

    it('trả về 400 ICD10_NOT_FOUND khi mã ICD-10 không có trong danh mục', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        doctorId: 'doctor-1',
        status: MedicalRecordStatus.InProgress,
      } as MedicalRecord);
      icd10Repo.findOne.mockResolvedValue(null);

      await expect(
        service.update('record-1', { icd10Code: 'ZZZ99' }, doctorUser),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.BAD_REQUEST,
        code: ErrorCodes.ICD10_NOT_FOUND,
      });
    });
  });

  describe('findOne (TV4-02, BR-16)', () => {
    it('trả về chi tiết bệnh án kèm tên ICD-10 và đơn thuốc cho đúng bệnh nhân chủ sở hữu', async () => {
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        appointmentId: 'appt-1',
        patientId: 'patient-1',
        doctorId: 'doctor-1',
        systolicBp: 120,
        diastolicBp: 80,
        icd10Code: 'J06.9',
        icd10: { code: 'J06.9', nameVi: 'Viêm đường hô hấp trên cấp' },
        status: MedicalRecordStatus.Finalized,
      } as unknown as MedicalRecord);

      dataSource.query
        .mockResolvedValueOnce([
          {
            id: 'pres-1',
            medicalRecordId: 'record-1',
            doctorId: 'doctor-1',
            status: PrescriptionStatus.Issued,
            note: 'Uống sau ăn',
            issuedAt: new Date(),
            dispensedBy: null,
            dispensedAt: null,
            cancelReason: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'item-1',
            medicineId: 'med-1',
            medicineCode: 'MED01',
            medicineName: 'Paracetamol 500mg',
            unit: 'viên',
            quantity: 10,
            unitPrice: 2000,
            dosage: '1 viên/lần',
            usageNote: 'Ngày 2 lần sau ăn',
          },
        ]);

      const detail = await service.findOne('record-1', {
        id: 'user-patient-1',
        role: Role.Patient,
        patientId: 'patient-1',
      });

      expect(detail.icd10Name).toBe('Viêm đường hô hấp trên cấp');
      expect(detail.prescription?.id).toBe('pres-1');
      expect(detail.prescription?.items).toHaveLength(1);
      expect(detail.prescription?.items[0].medicineName).toBe('Paracetamol 500mg');
    });

    it('trả về 403 khi bệnh nhân xem bệnh án của bệnh nhân khác (BR-16)', async () => {
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        patientId: 'patient-1',
        doctorId: 'doctor-1',
      } as MedicalRecord);

      await expect(
        service.findOne('record-1', {
          id: 'user-patient-2',
          role: Role.Patient,
          patientId: 'patient-2',
        }),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.FORBIDDEN,
        code: ErrorCodes.FORBIDDEN,
      });
    });
  });
});
