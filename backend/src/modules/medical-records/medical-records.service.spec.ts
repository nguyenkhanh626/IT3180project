import { HttpStatus } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  AppointmentStatus,
  InvoiceStatus,
  MedicalRecordStatus,
  PrescriptionStatus,
  Role,
  ServiceOrderStatus,
  ServiceType,
} from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { OwnershipService } from '../../common/services/ownership.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AppointmentsService } from '../appointments/appointments.service';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Icd10 } from '../catalog/entities/icd10.entity';
import { Service } from '../catalog/entities/service.entity';
import { Doctor } from '../doctors/entities/doctor.entity';
import { Invoice } from '../invoices/entities/invoice.entity';
import { InvoicesService } from '../invoices/invoices.service';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { MedicalRecord } from './entities/medical-record.entity';
import { ServiceOrder } from './entities/service-order.entity';
import { MedicalRecordsService } from './medical-records.service';

describe('MedicalRecordsService (TV4-01, TV4-02, TV4-04)', () => {
  let service: MedicalRecordsService;
  let dataSource: { transaction: jest.Mock; query: jest.Mock };
  let doctorRepo: { findOne: jest.Mock };
  let recordRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let serviceOrderRepo: {
    count: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let catalogServiceRepo: { find: jest.Mock };
  let icd10Repo: { findOne: jest.Mock };
  let appointmentsService: { markInProgress: jest.Mock; markCompleted: jest.Mock };
  let invoicesService: { createForVisit: jest.Mock };
  let prescriptionsService: { finalizeForMedicalRecord: jest.Mock };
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
    serviceOrderRepo = {
      count: jest.fn().mockResolvedValue(0),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      create: jest.fn((input: Partial<ServiceOrder>) => input as ServiceOrder),
      save: jest.fn(async (input: ServiceOrder | ServiceOrder[]) => {
        if (Array.isArray(input)) {
          return input.map((item, idx) => ({
            ...item,
            id: item.id ?? `so-${idx + 1}`,
            createdAt: new Date(),
            updatedAt: new Date(),
          }));
        }
        return {
          ...input,
          id: input.id ?? 'so-1',
          createdAt: input.createdAt ?? new Date(),
          updatedAt: new Date(),
        };
      }),
    };
    catalogServiceRepo = { find: jest.fn().mockResolvedValue([]) };
    icd10Repo = { findOne: jest.fn() };
    appointmentsService = {
      markInProgress: jest.fn(),
      markCompleted: jest.fn(),
    };
    invoicesService = {
      createForVisit: jest.fn(),
    };
    prescriptionsService = {
      finalizeForMedicalRecord: jest.fn().mockResolvedValue(null),
    };
    ownershipService = new OwnershipService();

    mockManager = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === Doctor) return doctorRepo as unknown as Repository<Doctor>;
        if (entity === MedicalRecord) return recordRepo as unknown as Repository<MedicalRecord>;
        if (entity === ServiceOrder) {
          return serviceOrderRepo as unknown as Repository<ServiceOrder>;
        }
        if (entity === Service) {
          return catalogServiceRepo as unknown as Repository<Service>;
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

    service = new MedicalRecordsService(
      dataSource as unknown as DataSource,
      recordRepo as unknown as Repository<MedicalRecord>,
      serviceOrderRepo as unknown as Repository<ServiceOrder>,
      doctorRepo as unknown as Repository<Doctor>,
      icd10Repo as unknown as Repository<Icd10>,
      appointmentsService as unknown as AppointmentsService,
      invoicesService as unknown as InvoicesService,
      prescriptionsService as unknown as PrescriptionsService,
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

  describe('update & findOne (TV4-02)', () => {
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

  describe('finalize (TV4-04)', () => {
    it('chốt bệnh án thành công: khóa bệnh án, phát hành đơn, hoàn tất lịch hẹn và sinh hóa đơn trong 1 transaction', async () => {
      const record = {
        id: 'record-1',
        appointmentId: 'appt-1',
        patientId: 'patient-1',
        doctorId: 'doctor-1',
        icd10Code: 'J06.9',
        status: MedicalRecordStatus.InProgress,
        finalizedAt: null,
      } as unknown as MedicalRecord;

      const generatedInvoice = {
        id: 'inv-1',
        invoiceCode: 'HD-20261209-0001',
        appointmentId: 'appt-1',
        status: InvoiceStatus.Issued,
        totalAmount: 150000,
      } as Invoice;

      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne
        .mockResolvedValueOnce(record)
        .mockResolvedValueOnce({ ...record, status: MedicalRecordStatus.Finalized });
      serviceOrderRepo.count.mockResolvedValue(0);
      appointmentsService.markCompleted.mockResolvedValue({
        id: 'appt-1',
        status: AppointmentStatus.Completed,
      });
      invoicesService.createForVisit.mockResolvedValue(generatedInvoice);

      const res = await service.finalize('record-1', doctorUser);

      expect(record.status).toBe(MedicalRecordStatus.Finalized);
      expect(record.finalizedAt).toBeInstanceOf(Date);
      expect(prescriptionsService.finalizeForMedicalRecord).toHaveBeenCalledWith(
        'record-1',
        mockManager,
      );
      expect(appointmentsService.markCompleted).toHaveBeenCalledWith('appt-1', mockManager);
      expect(invoicesService.createForVisit).toHaveBeenCalledWith('appt-1', mockManager);
      expect(res.invoice.invoiceCode).toBe('HD-20261209-0001');
      expect(res.medicalRecord.status).toBe(MedicalRecordStatus.Finalized);
    });

    it('trả về 400 ICD10_REQUIRED khi thiếu mã chẩn đoán ICD-10', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        appointmentId: 'appt-1',
        doctorId: 'doctor-1',
        icd10Code: null,
        status: MedicalRecordStatus.InProgress,
      } as MedicalRecord);

      await expect(service.finalize('record-1', doctorUser)).rejects.toMatchObject({
        httpStatus: HttpStatus.BAD_REQUEST,
        code: ErrorCodes.ICD10_REQUIRED,
      });
      expect(invoicesService.createForVisit).not.toHaveBeenCalled();
    });

    it('trả về 409 RECORD_LOCKED khi chốt bệnh án lần hai', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        appointmentId: 'appt-1',
        doctorId: 'doctor-1',
        icd10Code: 'J06.9',
        status: MedicalRecordStatus.Finalized,
      } as MedicalRecord);

      await expect(service.finalize('record-1', doctorUser)).rejects.toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.RECORD_LOCKED,
      });
    });

    it('trả về 409 PENDING_SERVICE_ORDERS khi còn chỉ định cận lâm sàng ở trạng thái ordered', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        appointmentId: 'appt-1',
        doctorId: 'doctor-1',
        icd10Code: 'J06.9',
        status: MedicalRecordStatus.InProgress,
      } as MedicalRecord);
      serviceOrderRepo.count.mockResolvedValue(1);

      await expect(service.finalize('record-1', doctorUser)).rejects.toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.PENDING_SERVICE_ORDERS,
      });
    });

    it('rollback toàn bộ transaction khi createForVisit ném lỗi: bệnh án và lịch hẹn giữ nguyên in_progress', async () => {
      const dbState = {
        record: {
          id: 'record-1',
          appointmentId: 'appt-1',
          patientId: 'patient-1',
          doctorId: 'doctor-1',
          icd10Code: 'J06.9' as string | null,
          status: MedicalRecordStatus.InProgress,
          finalizedAt: null as Date | null,
        },
        appointment: {
          id: 'appt-1',
          status: AppointmentStatus.InProgress,
        },
      };

      // Giả lập transaction thật: snapshot trước khi chạy callback và khôi phục nếu ném lỗi
      dataSource.transaction.mockImplementation(
        async (cb: (manager: EntityManager) => Promise<unknown>) => {
          const snapshot = {
            record: { ...dbState.record },
            appointment: { ...dbState.appointment },
          };
          try {
            return await cb(mockManager as EntityManager);
          } catch (error) {
            dbState.record = snapshot.record;
            dbState.appointment = snapshot.appointment;
            throw error;
          }
        },
      );

      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockImplementation(async () => ({ ...dbState.record }));
      recordRepo.save.mockImplementation(async (entity: MedicalRecord) => {
        dbState.record = { ...dbState.record, ...entity };
        return dbState.record;
      });
      appointmentsService.markCompleted.mockImplementation(async () => {
        dbState.appointment.status = AppointmentStatus.Completed;
        return dbState.appointment;
      });
      invoicesService.createForVisit.mockRejectedValue(
        AppError.badRequest(
          ErrorCodes.CONSULTATION_SERVICE_NOT_FOUND,
          'Không tìm thấy dịch vụ khám cho chuyên khoa',
        ),
      );

      await expect(service.finalize('record-1', doctorUser)).rejects.toMatchObject({
        code: ErrorCodes.CONSULTATION_SERVICE_NOT_FOUND,
      });

      expect(dbState.record.status).toBe(MedicalRecordStatus.InProgress);
      expect(dbState.record.finalizedAt).toBeNull();
      expect(dbState.appointment.status).toBe(AppointmentStatus.InProgress);
    });
  });

  describe('getTopDiseasesReport (TV4-07)', () => {
    it('đếm bệnh án finalized theo mã ICD-10 và tính tỷ lệ % làm tròn 1 chữ số thập phân', async () => {
      dataSource.query.mockResolvedValueOnce([{ totalCases: 20 }]).mockResolvedValueOnce([
        { icd10Code: 'J06.9', icd10Name: 'Viêm đường hô hấp trên cấp', count: 9 },
        { icd10Code: 'I10', icd10Name: 'Tăng huyết áp vô căn', count: 5 },
      ]);

      const report = await service.getTopDiseasesReport({
        from: '2026-12-01',
        to: '2026-12-10',
        limit: 10,
      });

      expect(report.totalCases).toBe(20);
      expect(report.items).toEqual([
        {
          icd10Code: 'J06.9',
          icd10Name: 'Viêm đường hô hấp trên cấp',
          count: 9,
          percentage: 45,
        },
        {
          icd10Code: 'I10',
          icd10Name: 'Tăng huyết áp vô căn',
          count: 5,
          percentage: 25,
        },
      ]);
    });

    it('trả danh sách rỗng khi không có bệnh án finalized nào trong khoảng thời gian', async () => {
      dataSource.query.mockResolvedValueOnce([{ totalCases: 0 }]);

      const report = await service.getTopDiseasesReport({
        from: '2026-12-01',
        to: '2026-12-10',
        limit: 10,
      });

      expect(report.totalCases).toBe(0);
      expect(report.items).toEqual([]);
      expect(dataSource.query).toHaveBeenCalledTimes(1);
    });

    it('trả về 400 INVALID_DATE_RANGE khi from > to', async () => {
      await expect(
        service.getTopDiseasesReport({
          from: '2026-12-20',
          to: '2026-12-10',
          limit: 10,
        }),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.BAD_REQUEST,
        code: ErrorCodes.INVALID_DATE_RANGE,
      });
    });
  });

  describe('serviceOrders (TV4-08)', () => {
    it('chỉ định dịch vụ lab/imaging và snapshot đơn giá hiện tại (BR-15)', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        doctorId: 'doctor-1',
        status: MedicalRecordStatus.InProgress,
      } as MedicalRecord);
      catalogServiceRepo.find.mockResolvedValue([
        {
          id: 'svc-lab-1',
          code: 'XN-CTM',
          name: 'Tổng phân tích tế bào máu',
          type: ServiceType.Lab,
          price: 120000,
          isActive: true,
        },
        {
          id: 'svc-img-1',
          code: 'CDHA-XQ',
          name: 'Chụp X-quang ngực thẳng',
          type: ServiceType.Imaging,
          price: 180000,
          isActive: true,
        },
      ]);

      const created = await service.createServiceOrders(
        'record-1',
        { serviceIds: ['svc-lab-1', 'svc-img-1'] },
        doctorUser,
      );

      expect(created).toHaveLength(2);
      expect(created[0].unitPrice).toBe(120000);
      expect(created[0].status).toBe(ServiceOrderStatus.Ordered);
      expect(created[1].serviceType).toBe(ServiceType.Imaging);
    });

    it('từ chối chỉ định dịch vụ loại consultation (400 INVALID_SERVICE_TYPE)', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      recordRepo.findOne.mockResolvedValue({
        id: 'record-1',
        doctorId: 'doctor-1',
        status: MedicalRecordStatus.InProgress,
      } as MedicalRecord);
      catalogServiceRepo.find.mockResolvedValue([
        {
          id: 'svc-consult-1',
          code: 'KHAM-NOI',
          name: 'Khám Nội tổng quát',
          type: ServiceType.Consultation,
          price: 150000,
          isActive: true,
        },
      ]);

      await expect(
        service.createServiceOrders('record-1', { serviceIds: ['svc-consult-1'] }, doctorUser),
      ).rejects.toMatchObject({
        httpStatus: HttpStatus.BAD_REQUEST,
        code: ErrorCodes.INVALID_SERVICE_TYPE,
      });
    });

    it('nhập kết quả cận lâm sàng chuyển ordered -> completed và lưu performedAt', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      serviceOrderRepo.findOne.mockResolvedValue({
        id: 'so-1',
        medicalRecordId: 'record-1',
        serviceId: 'svc-lab-1',
        unitPrice: 120000,
        status: ServiceOrderStatus.Ordered,
        resultText: null,
        performedAt: null,
        medicalRecord: {
          id: 'record-1',
          doctorId: 'doctor-1',
          status: MedicalRecordStatus.InProgress,
        },
        service: {
          id: 'svc-lab-1',
          code: 'XN-CTM',
          name: 'Tổng phân tích tế bào máu',
          type: ServiceType.Lab,
        },
      });

      const updated = await service.updateServiceOrderResult(
        'so-1',
        { resultText: 'Bạch cầu 7.8 G/L - bình thường' },
        doctorUser,
      );

      expect(updated.status).toBe(ServiceOrderStatus.Completed);
      expect(updated.resultText).toBe('Bạch cầu 7.8 G/L - bình thường');
      expect(updated.performedAt).toBeInstanceOf(Date);
    });

    it('hủy chỉ định cận lâm sàng chuyển ordered -> cancelled và chặn hủy lần hai (409)', async () => {
      doctorRepo.findOne.mockResolvedValue(doctorEntity);
      serviceOrderRepo.findOne.mockResolvedValueOnce({
        id: 'so-1',
        medicalRecordId: 'record-1',
        serviceId: 'svc-lab-1',
        unitPrice: 120000,
        status: ServiceOrderStatus.Ordered,
        medicalRecord: {
          id: 'record-1',
          doctorId: 'doctor-1',
          status: MedicalRecordStatus.InProgress,
        },
      });

      const cancelled = await service.cancelServiceOrder('so-1', doctorUser);
      expect(cancelled.status).toBe(ServiceOrderStatus.Cancelled);

      serviceOrderRepo.findOne.mockResolvedValueOnce({
        id: 'so-1',
        status: ServiceOrderStatus.Completed,
        medicalRecord: {
          id: 'record-1',
          doctorId: 'doctor-1',
          status: MedicalRecordStatus.InProgress,
        },
      });

      await expect(service.cancelServiceOrder('so-1', doctorUser)).rejects.toMatchObject({
        httpStatus: HttpStatus.CONFLICT,
        code: ErrorCodes.INVALID_TRANSITION,
      });
    });
  });
});
