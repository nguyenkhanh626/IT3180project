import { HttpStatus } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AppointmentStatus, MedicalRecordStatus, Role } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AppointmentsService } from '../appointments/appointments.service';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Doctor } from '../doctors/entities/doctor.entity';
import { MedicalRecord } from './entities/medical-record.entity';
import { MedicalRecordsService } from './medical-records.service';

describe('MedicalRecordsService (TV4-01)', () => {
  let service: MedicalRecordsService;
  let dataSource: { transaction: jest.Mock };
  let doctorRepo: { findOne: jest.Mock };
  let recordRepo: { findOne: jest.Mock; create: jest.Mock; save: jest.Mock };
  let appointmentsService: { markInProgress: jest.Mock };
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
    appointmentsService = {
      markInProgress: jest.fn(),
    };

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
    };

    service = new MedicalRecordsService(
      dataSource as unknown as DataSource,
      recordRepo as unknown as Repository<MedicalRecord>,
      doctorRepo as unknown as Repository<Doctor>,
      appointmentsService as unknown as AppointmentsService,
    );
  });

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
    expect(recordRepo.create).toHaveBeenCalledWith({
      appointmentId: 'appt-1',
      patientId: 'patient-1',
      doctorId: 'doctor-1',
      status: MedicalRecordStatus.InProgress,
    });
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
    expect(recordRepo.save).not.toHaveBeenCalled();
  });

  it('trả về 403 nếu bác sĩ khác bấm bắt đầu khám cho lịch hẹn đã có bệnh án', async () => {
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

  it('trả về 403 nếu bác sĩ khác bấm bắt đầu khám (markInProgress từ chối)', async () => {
    doctorRepo.findOne.mockResolvedValue(doctorEntity);
    recordRepo.findOne.mockResolvedValue(null);
    appointmentsService.markInProgress.mockRejectedValue(
      new AppError('FORBIDDEN_DOCTOR_APPOINTMENT', 'Không thuộc bác sĩ này', HttpStatus.FORBIDDEN),
    );

    await expect(
      service.startExamination({ appointmentId: 'appt-1' }, doctorUser),
    ).rejects.toMatchObject({
      httpStatus: HttpStatus.FORBIDDEN,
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

  it('trả về 403 nếu tài khoản chưa có hồ sơ bác sĩ', async () => {
    doctorRepo.findOne.mockResolvedValue(null);

    await expect(
      service.startExamination({ appointmentId: 'appt-1' }, doctorUser),
    ).rejects.toMatchObject({
      httpStatus: HttpStatus.FORBIDDEN,
      code: ErrorCodes.DOCTOR_NOT_FOUND,
    });
  });
});
