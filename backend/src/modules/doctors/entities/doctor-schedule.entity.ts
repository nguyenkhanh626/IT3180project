import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Doctor } from './doctor.entity';

/**
 * Bang doctor_schedules - lich lam viec tuan cua bac si, sinh slot 30 phut (BR-01).
 * Chu so huu: module doctors (TV2).
 */
@Entity('doctor_schedules')
@Unique('uq_doctor_schedules_doctor_weekday_start', ['doctorId', 'weekday', 'startTime'])
export class DoctorSchedule {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'doctor_id', type: 'uuid' })
  doctorId!: string;

  @ManyToOne(() => Doctor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'doctor_id', foreignKeyConstraintName: 'fk_doctor_schedules_doctor_id' })
  doctor?: Doctor;

  /** 1 = thu 2 ... 7 = chu nhat. */
  @Column({ type: 'smallint' })
  weekday!: number;

  /** Dang chuoi 'HH:mm:ss' (TypeORM tra ve string voi cot time). */
  @Column({ name: 'start_time', type: 'time' })
  startTime!: string;

  @Column({ name: 'end_time', type: 'time' })
  endTime!: string;

  @Column({ name: 'slot_minutes', type: 'smallint', default: 30 })
  slotMinutes!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
