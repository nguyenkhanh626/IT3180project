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
import { MedicalRecordStatus } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { Icd10 } from '../../catalog/entities/icd10.entity';
import { Doctor } from '../../doctors/entities/doctor.entity';
import { Patient } from '../../patients/entities/patient.entity';

/**
 * Bang medical_records - benh an cua 1 luot kham (UNIQUE appointment_id).
 * Sinh hieu de dang numeric, BMI do server tinh (BR-09).
 * Chu so huu: module medical-records (TV4).
 */
@Entity('medical_records')
@Unique('uq_medical_records_appointment_id', ['appointmentId'])
@Index('ix_medical_records_patient_created', ['patientId', 'createdAt'])
@Index('ix_medical_records_status', ['status'])
export class MedicalRecord {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'appointment_id', type: 'uuid' })
  appointmentId!: string;

  @ManyToOne(() => Appointment, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'appointment_id',
    foreignKeyConstraintName: 'fk_medical_records_appointment_id',
  })
  appointment?: Appointment;

  @Column({ name: 'patient_id', type: 'uuid' })
  patientId!: string;

  @ManyToOne(() => Patient, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'patient_id', foreignKeyConstraintName: 'fk_medical_records_patient_id' })
  patient?: Patient;

  @Column({ name: 'doctor_id', type: 'uuid' })
  doctorId!: string;

  @ManyToOne(() => Doctor, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'doctor_id', foreignKeyConstraintName: 'fk_medical_records_doctor_id' })
  doctor?: Doctor;

  /** Sinh hieu (BR-09). */
  @Column({
    name: 'height_cm',
    type: 'numeric',
    precision: 5,
    scale: 1,
    nullable: true,
    transformer: numericTransformer,
  })
  heightCm!: number | null;

  @Column({
    name: 'weight_kg',
    type: 'numeric',
    precision: 5,
    scale: 1,
    nullable: true,
    transformer: numericTransformer,
  })
  weightKg!: number | null;

  @Column({
    type: 'numeric',
    precision: 4,
    scale: 1,
    nullable: true,
    transformer: numericTransformer,
  })
  bmi!: number | null;

  @Column({
    name: 'temperature_c',
    type: 'numeric',
    precision: 3,
    scale: 1,
    nullable: true,
    transformer: numericTransformer,
  })
  temperatureC!: number | null;

  @Column({ name: 'heart_rate', type: 'smallint', nullable: true })
  heartRate!: number | null;

  @Column({ name: 'respiratory_rate', type: 'smallint', nullable: true })
  respiratoryRate!: number | null;

  @Column({ name: 'systolic_bp', type: 'smallint', nullable: true })
  systolicBp!: number | null;

  @Column({ name: 'diastolic_bp', type: 'smallint', nullable: true })
  diastolicBp!: number | null;

  @Column({ name: 'spo2', type: 'smallint', nullable: true })
  spo2!: number | null;

  @Column({ type: 'text', nullable: true })
  symptoms!: string | null;

  @Column({ name: 'medical_history', type: 'text', nullable: true })
  medicalHistory!: string | null;

  @Column({ name: 'icd10_code', type: 'varchar', length: 10, nullable: true })
  icd10Code!: string | null;

  @ManyToOne(() => Icd10, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'icd10_code', foreignKeyConstraintName: 'fk_medical_records_icd10_code' })
  icd10?: Icd10 | null;

  @Column({ name: 'diagnosis_note', type: 'text', nullable: true })
  diagnosisNote!: string | null;

  @Column({ type: 'text', nullable: true })
  conclusion!: string | null;

  @Column({ type: 'varchar', length: 20, default: MedicalRecordStatus.InProgress })
  status!: MedicalRecordStatus;

  @Column({ name: 'finalized_at', type: 'timestamptz', nullable: true })
  finalizedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
