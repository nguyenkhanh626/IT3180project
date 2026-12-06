import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { AppointmentSource, AppointmentStatus } from '../../../common/enums';
import { Doctor } from '../../doctors/entities/doctor.entity';
import { Patient } from '../../patients/entities/patient.entity';
import { User } from '../../users/entities/user.entity';

/**
 * Bang appointments - lich hen / luot kham.
 * - start_time, end_time cho phep NULL voi luot kham vang lai (walk-in chua co gio hen).
 * - Partial unique index ux_appointments_slot dam bao 1 slot chi 1 lich dang hoat dong (BR-02).
 * Chu so huu: module appointments (TV2).
 */
@Entity('appointments')
@Unique('uq_appointments_doctor_date_queue', ['doctorId', 'appointmentDate', 'queueNumber'])
@Index('ix_appointments_date_status', ['appointmentDate', 'status'])
@Index('ix_appointments_patient_id', ['patientId'])
@Index('ix_appointments_doctor_id', ['doctorId'])
@Index('ux_appointments_slot', ['doctorId', 'appointmentDate', 'startTime'], {
  unique: true,
  where: `"status" NOT IN ('${AppointmentStatus.Cancelled}', '${AppointmentStatus.NoShow}') AND "start_time" IS NOT NULL`,
})
export class Appointment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'patient_id', type: 'uuid' })
  patientId!: string;

  @ManyToOne(() => Patient, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'patient_id', foreignKeyConstraintName: 'fk_appointments_patient_id' })
  patient?: Patient;

  @Column({ name: 'doctor_id', type: 'uuid' })
  doctorId!: string;

  @ManyToOne(() => Doctor, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'doctor_id', foreignKeyConstraintName: 'fk_appointments_doctor_id' })
  doctor?: Doctor;

  @Column({ name: 'appointment_date', type: 'date' })
  appointmentDate!: string;

  @Column({ name: 'start_time', type: 'time', nullable: true })
  startTime!: string | null;

  @Column({ name: 'end_time', type: 'time', nullable: true })
  endTime!: string | null;

  @Column({ type: 'varchar', length: 10, default: AppointmentSource.Online })
  source!: AppointmentSource;

  @Column({ type: 'varchar', length: 20, default: AppointmentStatus.Pending })
  status!: AppointmentStatus;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ name: 'queue_number', type: 'integer', nullable: true })
  queueNumber!: number | null;

  @Column({ name: 'checked_in_at', type: 'timestamptz', nullable: true })
  checkedInAt!: Date | null;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason!: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by', foreignKeyConstraintName: 'fk_appointments_created_by' })
  createdByUser?: User | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
