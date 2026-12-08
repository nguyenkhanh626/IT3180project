import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AppointmentStatus } from '../../common/enums';
import { DoctorSchedule } from '../doctors/entities/doctor-schedule.entity';
import { Doctor } from '../doctors/entities/doctor.entity';
import { Patient } from '../patients/entities/patient.entity';
import { AppointmentsService } from './appointments.service';
import { Appointment } from './entities/appointment.entity';

type FindOneFn = (...args: unknown[]) => Promise<Appointment | null>;
type SaveFn = (entity: Appointment) => Promise<Appointment>;

describe('AppointmentsService - TV4 helpers', () => {
  let service: AppointmentsService;
  let appointmentRepo: {
    findOne: jest.Mock<FindOneFn>;
    save: jest.Mock<SaveFn>;
  };

  beforeEach(async () => {
    appointmentRepo = {
      findOne: jest.fn<FindOneFn>(),
      save: jest.fn<SaveFn>(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        { provide: getRepositoryToken(Appointment), useValue: appointmentRepo },
        { provide: getRepositoryToken(Doctor), useValue: {} },
        { provide: getRepositoryToken(DoctorSchedule), useValue: {} },
        { provide: getRepositoryToken(Patient), useValue: {} },
      ],
    }).compile();

    service = module.get<AppointmentsService>(AppointmentsService);
  });

  it('markInProgress should update status to in_progress when doctor matches and status is checked_in', async () => {
    const appt = {
      id: 'appt-1',
      doctorId: 'doc-1',
      status: AppointmentStatus.CheckedIn,
    } as Appointment;
    appointmentRepo.findOne.mockResolvedValue(appt);
    appointmentRepo.save.mockImplementation(async (val) => val);

    const res = await service.markInProgress('appt-1', 'doc-1');
    expect(res.status).toBe(AppointmentStatus.InProgress);
  });

  it('markInProgress should reject when doctorId does not match', async () => {
    const appt = {
      id: 'appt-1',
      doctorId: 'doc-1',
      status: AppointmentStatus.CheckedIn,
    } as Appointment;
    appointmentRepo.findOne.mockResolvedValue(appt);

    await expect(service.markInProgress('appt-1', 'doc-2')).rejects.toThrow();
  });

  it('markCompleted should update status to completed when in_progress', async () => {
    const appt = {
      id: 'appt-1',
      doctorId: 'doc-1',
      status: AppointmentStatus.InProgress,
    } as Appointment;
    appointmentRepo.findOne.mockResolvedValue(appt);
    appointmentRepo.save.mockImplementation(async (val) => val);

    const res = await service.markCompleted('appt-1');
    expect(res.status).toBe(AppointmentStatus.Completed);
  });
});
