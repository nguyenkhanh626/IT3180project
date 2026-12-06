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
import { PrescriptionStatus } from '../../../common/enums';
import { Doctor } from '../../doctors/entities/doctor.entity';
import { MedicalRecord } from '../../medical-records/entities/medical-record.entity';
import { User } from '../../users/entities/user.entity';

/**
 * Bang prescriptions - don thuoc cua 1 benh an (UNIQUE medical_record_id, BR: don rong thi xoa).
 * Chu so huu: module prescriptions (TV4).
 */
@Entity('prescriptions')
@Unique('uq_prescriptions_medical_record_id', ['medicalRecordId'])
export class Prescription {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'medical_record_id', type: 'uuid' })
  medicalRecordId!: string;

  @ManyToOne(() => MedicalRecord, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'medical_record_id',
    foreignKeyConstraintName: 'fk_prescriptions_medical_record_id',
  })
  medicalRecord?: MedicalRecord;

  @Column({ name: 'doctor_id', type: 'uuid', nullable: true })
  doctorId!: string | null;

  @ManyToOne(() => Doctor, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'doctor_id', foreignKeyConstraintName: 'fk_prescriptions_doctor_id' })
  doctor?: Doctor | null;

  @Column({ type: 'varchar', length: 20, default: PrescriptionStatus.Draft })
  status!: PrescriptionStatus;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @Column({ name: 'issued_at', type: 'timestamptz', nullable: true })
  issuedAt!: Date | null;

  @Column({ name: 'dispensed_by', type: 'uuid', nullable: true })
  dispensedBy!: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'dispensed_by', foreignKeyConstraintName: 'fk_prescriptions_dispensed_by' })
  dispensedByUser?: User | null;

  @Column({ name: 'dispensed_at', type: 'timestamptz', nullable: true })
  dispensedAt!: Date | null;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
