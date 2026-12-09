import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { MedicalRecordStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AppointmentsService } from '../appointments/appointments.service';
import { Doctor } from '../doctors/entities/doctor.entity';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { MedicalRecord } from './entities/medical-record.entity';

@Injectable()
export class MedicalRecordsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(MedicalRecord)
    private readonly medicalRecordRepo: Repository<MedicalRecord>,
    @InjectRepository(Doctor)
    private readonly doctorRepo: Repository<Doctor>,
    private readonly appointmentsService: AppointmentsService,
  ) {}

  /**
   * Bắt đầu khám bệnh từ lịch hẹn (TV4-01).
   * - Nếu lịch hẹn đã có bệnh án của chính bác sĩ thì trả về luôn (Tiếp tục khám).
   * - Nếu lịch hẹn thuộc bác sĩ khác -> 403.
   * - Nếu lịch hẹn chưa check-in -> 409.
   */
  async startExamination(
    dto: CreateMedicalRecordDto,
    currentUser: AuthUser,
  ): Promise<MedicalRecord> {
    return this.dataSource.transaction(async (manager) => {
      const doctorRepo = manager.getRepository(Doctor);
      const recordRepo = manager.getRepository(MedicalRecord);

      const doctor = await doctorRepo.findOne({ where: { userId: currentUser.id } });
      if (!doctor) {
        throw AppError.forbidden(
          ErrorCodes.DOCTOR_NOT_FOUND,
          'Tài khoản chưa được liên kết với hồ sơ bác sĩ.',
        );
      }

      const existing = await recordRepo.findOne({
        where: { appointmentId: dto.appointmentId },
      });
      if (existing) {
        if (existing.doctorId !== doctor.id) {
          throw AppError.forbidden(
            ErrorCodes.FORBIDDEN,
            'Bạn không có quyền khám lịch hẹn của bác sĩ khác.',
          );
        }
        return existing;
      }

      let appointment;
      try {
        appointment = await this.appointmentsService.markInProgress(
          dto.appointmentId,
          doctor.id,
          manager,
        );
      } catch (error) {
        if (
          error instanceof AppError &&
          error.httpStatus === HttpStatus.BAD_REQUEST &&
          error.code === 'INVALID_APPOINTMENT_STATUS'
        ) {
          throw AppError.conflict(ErrorCodes.INVALID_TRANSITION, error.message);
        }
        throw error;
      }

      const record = recordRepo.create({
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: doctor.id,
        status: MedicalRecordStatus.InProgress,
      });

      return recordRepo.save(record);
    });
  }
}
