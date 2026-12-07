import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Role } from '../../common/enums/role.enum';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { Specialty } from '../catalog/entities/specialty.entity';
import { User } from '../users/entities/user.entity';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { UpdateDoctorSchedulesDto } from './dto/update-doctor-schedules.dto';
import { DoctorSchedule } from './entities/doctor-schedule.entity';
import { Doctor } from './entities/doctor.entity';
import { Appointment } from '../appointments/entities/appointment.entity';

function getWeekday1To7(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new AppError(
      'INVALID_DATE',
      'Ngày phải có định dạng YYYY-MM-DD',
      HttpStatus.BAD_REQUEST,
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month ||
    utcDate.getUTCDate() !== day
  ) {
    throw new AppError('INVALID_DATE', 'Ngày không hợp lệ', HttpStatus.BAD_REQUEST);
  }
  const jsDay = utcDate.getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

function formatMinutesToHhMm(totalMinutes: number): string {
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseTimeToMinutes(value: string): number {
  const parts = value.split(':').map((item) => Number(item));
  const hours = parts[0] ?? 0;
  const minutes = parts[1] ?? 0;
  return hours * 60 + minutes;
}

function normalizeTimeString(value: string): string {
  const parts = value.split(':');
  const hh = (parts[0] ?? '00').padStart(2, '0');
  const mm = (parts[1] ?? '00').padStart(2, '0');
  const ss = (parts[2] ?? '00').padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

@Injectable()
export class DoctorsService {
  constructor(
    @InjectRepository(Appointment)
private readonly appointmentRepo: Repository<Appointment>,
    @InjectRepository(Doctor)
    private readonly doctorRepo: Repository<Doctor>,
    @InjectRepository(DoctorSchedule)
    private readonly scheduleRepo: Repository<DoctorSchedule>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Specialty)
    private readonly specialtyRepo: Repository<Specialty>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(specialtyId?: string): Promise<Doctor[]> {
    const qb = this.doctorRepo
      .createQueryBuilder('doctor')
      .leftJoinAndSelect('doctor.user', 'user')
      .leftJoinAndSelect('doctor.specialty', 'specialty');

    if (specialtyId) {
      qb.andWhere('doctor.specialtyId = :specialtyId', { specialtyId });
    }

    return qb.orderBy('user.fullName', 'ASC').getMany();
  }

  async findOne(id: string): Promise<Doctor> {
    const doctor = await this.doctorRepo.findOne({
      where: { id },
      relations: ['user', 'specialty'],
    });

    if (!doctor) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'DOCTOR_NOT_FOUND',
        'Không tìm thấy bác sĩ',
        HttpStatus.NOT_FOUND,
      );
    }

    return doctor;
  }

  async create(dto: CreateDoctorDto): Promise<Doctor> {
    const user = await this.userRepo.findOne({ where: { id: dto.userId } });
    if (!user || user.role !== Role.Doctor) {
      throw new AppError(
        'INVALID_DOCTOR_USER',
        'Tài khoản không tồn tại hoặc không thuộc vai trò bác sĩ',
        HttpStatus.BAD_REQUEST,
      );
    }

    const specialty = await this.specialtyRepo.findOne({ where: { id: dto.specialtyId } });
    if (!specialty) {
      throw new AppError(
        ErrorCodes.NOT_FOUND ?? 'SPECIALTY_NOT_FOUND',
        'Không tìm thấy chuyên khoa',
        HttpStatus.NOT_FOUND,
      );
    }

    const existingByUser = await this.doctorRepo.findOne({ where: { userId: dto.userId } });
    if (existingByUser) {
      throw new AppError(
        'DOCTOR_ALREADY_EXISTS',
        'Tài khoản này đã được gắn với hồ sơ bác sĩ',
        HttpStatus.CONFLICT,
      );
    }

    const existingByLicense = await this.doctorRepo.findOne({
      where: { licenseNumber: dto.licenseNumber },
    });
    if (existingByLicense) {
      throw new AppError(
        'LICENSE_NUMBER_EXISTS',
        'Số chứng chỉ hành nghề đã tồn tại',
        HttpStatus.CONFLICT,
      );
    }

    const doctor = this.doctorRepo.create({
      userId: dto.userId,
      specialtyId: dto.specialtyId,
      licenseNumber: dto.licenseNumber,
      bio: dto.bio ?? null,
    });

    return this.doctorRepo.save(doctor);
  }

  async update(id: string, dto: UpdateDoctorDto): Promise<Doctor> {
    const doctor = await this.findOne(id);

    if (dto.userId && dto.userId !== doctor.userId) {
      const user = await this.userRepo.findOne({ where: { id: dto.userId } });
      if (!user || user.role !== Role.Doctor) {
        throw new AppError(
          'INVALID_DOCTOR_USER',
          'Tài khoản không tồn tại hoặc không thuộc vai trò bác sĩ',
          HttpStatus.BAD_REQUEST,
        );
      }

      const duplicateUser = await this.doctorRepo.findOne({ where: { userId: dto.userId } });
      if (duplicateUser) {
        throw new AppError(
          'DOCTOR_ALREADY_EXISTS',
          'Tài khoản này đã được gắn với hồ sơ bác sĩ khác',
          HttpStatus.CONFLICT,
        );
      }
    }

    if (dto.specialtyId) {
      const specialty = await this.specialtyRepo.findOne({ where: { id: dto.specialtyId } });
      if (!specialty) {
        throw new AppError(
          ErrorCodes.NOT_FOUND ?? 'SPECIALTY_NOT_FOUND',
          'Không tìm thấy chuyên khoa',
          HttpStatus.NOT_FOUND,
        );
      }
    }

    if (dto.licenseNumber && dto.licenseNumber !== doctor.licenseNumber) {
      const duplicateLicense = await this.doctorRepo.findOne({
        where: { licenseNumber: dto.licenseNumber },
      });
      if (duplicateLicense) {
        throw new AppError(
          'LICENSE_NUMBER_EXISTS',
          'Số chứng chỉ hành nghề đã tồn tại',
          HttpStatus.CONFLICT,
        );
      }
    }

    Object.assign(doctor, dto);
    return this.doctorRepo.save(doctor);
  }

  async getSchedules(doctorId: string): Promise<DoctorSchedule[]> {
    await this.findOne(doctorId);
    return this.scheduleRepo.find({
      where: { doctorId },
      order: {
        weekday: 'ASC',
        startTime: 'ASC',
      },
    });
  }

  async updateSchedules(
    doctorId: string,
    dto: UpdateDoctorSchedulesDto,
  ): Promise<DoctorSchedule[]> {
    await this.findOne(doctorId);

    const normalized = dto.schedules.map((item) => {
      const startMin = parseTimeToMinutes(item.startTime);
      const endMin = parseTimeToMinutes(item.endTime);

      if (startMin >= endMin) {
        throw new AppError(
          'INVALID_SCHEDULE_RANGE',
          'Giờ bắt đầu phải nhỏ hơn giờ kết thúc',
          HttpStatus.BAD_REQUEST,
        );
      }

      return {
        weekday: item.weekday,
        startMin,
        endMin,
        startTime: normalizeTimeString(item.startTime),
        endTime: normalizeTimeString(item.endTime),
        slotMinutes: item.slotMinutes ?? 30,
      };
    });

    const byWeekday = new Map<number, typeof normalized>();
    for (const item of normalized) {
      const list = byWeekday.get(item.weekday) ?? [];
      list.push(item);
      byWeekday.set(item.weekday, list);
    }

    for (const [, dayItems] of byWeekday.entries()) {
      dayItems.sort((a, b) => a.startMin - b.startMin);
      for (let i = 1; i < dayItems.length; i++) {
        const prev = dayItems[i - 1];
        const curr = dayItems[i];
        if (curr.startMin < prev.endMin) {
          throw new AppError(
            'OVERLAPPING_SCHEDULE',
            'Các ca làm việc trong cùng một ngày không được chồng nhau',
            HttpStatus.BAD_REQUEST,
          );
        }
      }
    }

    return this.dataSource.transaction(async (manager) => {
      await manager.delete(DoctorSchedule, { doctorId });

      const entities = normalized.map((item) =>
        manager.create(DoctorSchedule, {
          doctorId,
          weekday: item.weekday,
          startTime: item.startTime,
          endTime: item.endTime,
          slotMinutes: item.slotMinutes,
          isActive: true,
        }),
      );

      if (entities.length === 0) {
        return [];
      }

      return manager.save(DoctorSchedule, entities);
    });
  }

  async getAvailableSlots(doctorId: string, date: string) {
    await this.findOne(doctorId);
    const weekday = getWeekday1To7(date);

    const daySchedules = await this.scheduleRepo.find({
      where: {
        doctorId,
        weekday,
        isActive: true,
      },
      order: { startTime: 'ASC' },
    });

    if (daySchedules.length === 0) {
      return [];
    }

    const bookedAppointments = await this.appointmentRepo.find({
      where: { doctorId } as never,
    });

    const bookedRanges = bookedAppointments
      .map((item) => item as unknown as Record<string, unknown>)
      .filter((appt) => {
        const status = String(appt.status ?? '').toLowerCase();
        if (status === 'cancelled' || status === 'canceled') {
          return false;
        }
        const rawDate = appt.appointmentDate ?? appt.date;
        if (rawDate instanceof Date) {
          return rawDate.toISOString().startsWith(date);
        }
        return String(rawDate ?? '').startsWith(date);
      })
      .map((appt) => {
        const startRaw = String(appt.startTime ?? '00:00');
        const endRaw = String(appt.endTime ?? '');
        const startMin = parseTimeToMinutes(startRaw);
        const endMin = endRaw ? parseTimeToMinutes(endRaw) : startMin + 30;
        return { startMin, endMin };
      });

    const slots: Array<{
      startTime: string;
      endTime: string;
      slotMinutes: number;
    }> = [];

    for (const schedule of daySchedules) {
      const startMin = parseTimeToMinutes(schedule.startTime);
      const endMin = parseTimeToMinutes(schedule.endTime);
      const step = schedule.slotMinutes > 0 ? schedule.slotMinutes : 30;

      for (let cursor = startMin; cursor + step <= endMin; cursor += step) {
        const slotStart = cursor;
        const slotEnd = cursor + step;

        const isBooked = bookedRanges.some(
          (range) => slotStart < range.endMin && slotEnd > range.startMin,
        );

        if (!isBooked) {
          slots.push({
            startTime: formatMinutesToHhMm(slotStart),
            endTime: formatMinutesToHhMm(slotEnd),
            slotMinutes: step,
          });
        }
      }
    }

    return slots;
  }
}