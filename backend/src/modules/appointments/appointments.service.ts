import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, QueryFailedError, Repository } from 'typeorm';
import {
  AppointmentSource,
  AppointmentStatus,
  Role,
} from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { DoctorSchedule } from '../doctors/entities/doctor-schedule.entity';
import { Doctor } from '../doctors/entities/doctor.entity';
import { Patient } from '../patients/entities/patient.entity';
import { CancelAppointmentDto } from './dto/cancel-appointment.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { Appointment } from './entities/appointment.entity';
import { CreateWalkInDto } from './dto/create-walkin.dto';

interface AuthUserPayload {
  id: string;
  role: Role;
}

function getWeekday1To7(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const day = utc.getUTCDay();
  return day === 0 ? 7 : day;
}

function normalizeTime(value: string): string {
  const parts = value.split(':');
  const hh = (parts[0] ?? '00').padStart(2, '0');
  const mm = (parts[1] ?? '00').padStart(2, '0');
  const ss = (parts[2] ?? '00').padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function parseMinutes(value: string): number {
  const [hh = '0', mm = '0'] = value.split(':');
  return Number(hh) * 60 + Number(mm);
}

function minutesToTime(total: number): string {
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:00`;
}

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepo: Repository<Appointment>,
    @InjectRepository(Doctor)
    private readonly doctorRepo: Repository<Doctor>,
    @InjectRepository(DoctorSchedule)
    private readonly scheduleRepo: Repository<DoctorSchedule>,
    @InjectRepository(Patient)
    private readonly patientRepo: Repository<Patient>,
  ) {}

  async create(dto: CreateAppointmentDto, currentUser: AuthUserPayload): Promise<Appointment> {
    const doctor = await this.doctorRepo.findOne({ where: { id: dto.doctorId } });
    if (!doctor) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'DOCTOR_NOT_FOUND',
        'Không tìm thấy bác sĩ',
        HttpStatus.NOT_FOUND,
      );
    }

    let resolvedPatientId = dto.patientId;
    if (currentUser.role === Role.Patient) {
      const patient = await this.patientRepo.findOne({
        where: { userId: currentUser.id },
      });
      if (!patient) {
        throw new AppError(
          'PATIENT_PROFILE_NOT_FOUND',
          'Tài khoản chưa liên kết hồ sơ bệnh nhân',
          HttpStatus.BAD_REQUEST,
        );
      }
      resolvedPatientId = patient.id;
    }

    if (!resolvedPatientId) {
      throw new AppError(
        'PATIENT_ID_REQUIRED',
        'Thiếu thông tin bệnh nhân đặt lịch',
        HttpStatus.BAD_REQUEST,
      );
    }

    const weekday = getWeekday1To7(dto.appointmentDate);
    const schedules = await this.scheduleRepo.find({
      where: {
        doctorId: dto.doctorId,
        weekday,
        isActive: true,
      },
    });

    const startNormalized = normalizeTime(dto.startTime);
    const startMin = parseMinutes(startNormalized);

    const matchedSchedule = schedules.find((s) => {
      const sStart = parseMinutes(s.startTime);
      const sEnd = parseMinutes(s.endTime);
      return startMin >= sStart && startMin + (s.slotMinutes || 30) <= sEnd;
    });

    if (!matchedSchedule) {
      throw new AppError(
        'SLOT_OUT_OF_SCHEDULE',
        'Khung giờ không nằm trong lịch làm việc của bác sĩ',
        HttpStatus.BAD_REQUEST,
      );
    }

    const step = matchedSchedule.slotMinutes > 0 ? matchedSchedule.slotMinutes : 30;
    const endNormalized = dto.endTime
      ? normalizeTime(dto.endTime)
      : minutesToTime(startMin + step);

    const existing = await this.appointmentRepo.findOne({
      where: {
        doctorId: dto.doctorId,
        appointmentDate: dto.appointmentDate,
        startTime: startNormalized,
        status: Not(AppointmentStatus.Cancelled),
      },
    });

    if (existing && (existing.status as AppointmentStatus) !== AppointmentStatus.NoShow) {
      throw new AppError(
        'APPOINTMENT_SLOT_TAKEN',
        'Khung giờ này đã có người đặt, vui lòng chọn khung giờ khác',
        HttpStatus.CONFLICT,
      );
    }

    const reasonParts = [dto.reason?.trim(), dto.notes?.trim()].filter(Boolean);

    const entity = this.appointmentRepo.create({
      patientId: resolvedPatientId,
      doctorId: dto.doctorId,
      appointmentDate: dto.appointmentDate,
      startTime: startNormalized,
      endTime: endNormalized,
      source:
        currentUser.role === Role.Patient
          ? AppointmentSource.Online
          : AppointmentSource.WalkIn,
      status: AppointmentStatus.Pending,
      reason: reasonParts.length > 0 ? reasonParts.join(' - ') : null,
      createdBy: currentUser.id,
    });

    try {
      return await this.appointmentRepo.save(entity);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } }).driverError?.code ===
          '23505'
      ) {
        throw new AppError(
          'APPOINTMENT_SLOT_TAKEN',
          'Khung giờ này vừa được đặt bởi người khác',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  async findAll(currentUser: AuthUserPayload, date?: string): Promise<Appointment[]> {
    const qb = this.appointmentRepo
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.doctor', 'doctor')
      .leftJoinAndSelect('doctor.user', 'doctorUser')
      .leftJoinAndSelect('doctor.specialty', 'specialty')
      .leftJoinAndSelect('appointment.patient', 'patient')
      .orderBy('appointment.appointmentDate', 'DESC')
      .addOrderBy('appointment.startTime', 'ASC');

    if (date) {
      qb.andWhere('appointment.appointmentDate = :date', { date });
    }

    if (currentUser.role === Role.Patient) {
      const patient = await this.patientRepo.findOne({
        where: { userId: currentUser.id },
      });
      if (!patient) return [];
      qb.andWhere('appointment.patientId = :patientId', { patientId: patient.id });
    }

    return qb.getMany();
  }

  async confirm(id: string): Promise<Appointment> {
    const appointment = await this.appointmentRepo.findOne({ where: { id } });
    if (!appointment) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'APPOINTMENT_NOT_FOUND',
        'Không tìm thấy lịch hẹn',
        HttpStatus.NOT_FOUND,
      );
    }
    if ((appointment.status as AppointmentStatus) !== AppointmentStatus.Pending) {
      throw new AppError(
        'INVALID_APPOINTMENT_STATUS',
        'Chỉ có thể xác nhận lịch hẹn đang ở trạng thái chờ xác nhận',
        HttpStatus.BAD_REQUEST,
      );
    }
    appointment.status = AppointmentStatus.Confirmed;
    return this.appointmentRepo.save(appointment);
  }

  async cancel(
    id: string,
    dto: CancelAppointmentDto,
    currentUser: AuthUserPayload,
  ): Promise<Appointment> {
    const appointment = await this.appointmentRepo.findOne({ where: { id } });
    if (!appointment) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'APPOINTMENT_NOT_FOUND',
        'Không tìm thấy lịch hẹn',
        HttpStatus.NOT_FOUND,
      );
    }

    if (currentUser.role === Role.Patient) {
      const patient = await this.patientRepo.findOne({
        where: { userId: currentUser.id },
      });
      if (!patient || appointment.patientId !== patient.id) {
        throw new AppError(
          'FORBIDDEN_APPOINTMENT',
          'Bạn không có quyền hủy lịch hẹn này',
          HttpStatus.FORBIDDEN,
        );
      }
    }

    const currentStatus = appointment.status as AppointmentStatus;
    if (
      currentStatus === AppointmentStatus.Cancelled ||
      currentStatus === AppointmentStatus.Completed
    ) {
      throw new AppError(
        'INVALID_APPOINTMENT_STATUS',
        'Không thể hủy lịch hẹn đã hoàn tất hoặc đã hủy',
        HttpStatus.BAD_REQUEST,
      );
    }

    appointment.status = AppointmentStatus.Cancelled;
    appointment.cancelReason = dto.cancelReason?.trim() || null;
    return this.appointmentRepo.save(appointment);
  }

  private async getNextQueueNumber(doctorId: string, appointmentDate: string): Promise<number> {
    const raw = await this.appointmentRepo
      .createQueryBuilder('appointment')
      .select('MAX(appointment.queueNumber)', 'maxQueue')
      .where('appointment.doctorId = :doctorId', { doctorId })
      .andWhere('appointment.appointmentDate = :appointmentDate', { appointmentDate })
      .getRawOne<{ maxQueue: string | number | null }>();

    const currentMax = raw?.maxQueue ? Number(raw.maxQueue) : 0;
    return currentMax + 1;
  }

  async checkIn(id: string): Promise<Appointment> {
    const appointment = await this.appointmentRepo.findOne({ where: { id } });
    if (!appointment) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'APPOINTMENT_NOT_FOUND',
        'Không tìm thấy lịch hẹn',
        HttpStatus.NOT_FOUND,
      );
    }

    const status = appointment.status as AppointmentStatus;
    if (status !== AppointmentStatus.Pending && status !== AppointmentStatus.Confirmed) {
      throw new AppError(
        'INVALID_APPOINTMENT_STATUS',
        'Chỉ có thể check-in lịch hẹn ở trạng thái chờ xác nhận hoặc đã xác nhận',
        HttpStatus.BAD_REQUEST,
      );
    }

    appointment.status = AppointmentStatus.CheckedIn;
    appointment.checkedInAt = new Date();
    if (!appointment.queueNumber) {
      appointment.queueNumber = await this.getNextQueueNumber(
        appointment.doctorId,
        appointment.appointmentDate,
      );
    }

    return this.appointmentRepo.save(appointment);
  }

  async createWalkIn(
    dto: CreateWalkInDto,
    currentUser: AuthUserPayload,
  ): Promise<Appointment> {
    const doctor = await this.doctorRepo.findOne({ where: { id: dto.doctorId } });
    if (!doctor) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'DOCTOR_NOT_FOUND',
        'Không tìm thấy bác sĩ',
        HttpStatus.NOT_FOUND,
      );
    }

    const patient = await this.patientRepo.findOne({ where: { id: dto.patientId } });
    if (!patient) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'PATIENT_NOT_FOUND',
        'Không tìm thấy hồ sơ bệnh nhân',
        HttpStatus.NOT_FOUND,
      );
    }

    const today = dto.appointmentDate ?? new Date().toISOString().slice(0, 10);
    const queueNumber = await this.getNextQueueNumber(dto.doctorId, today);

    const walkIn = this.appointmentRepo.create({
      patientId: dto.patientId,
      doctorId: dto.doctorId,
      appointmentDate: today,
      startTime: null,
      endTime: null,
      source: AppointmentSource.WalkIn,
      status: AppointmentStatus.CheckedIn,
      reason: dto.reason?.trim() || 'Khám vãng lai',
      queueNumber,
      checkedInAt: new Date(),
      createdBy: currentUser.id,
    });

    return this.appointmentRepo.save(walkIn);
  }
}