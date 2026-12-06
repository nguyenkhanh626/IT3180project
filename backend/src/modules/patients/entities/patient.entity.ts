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
import { BloodType, Gender, InsuranceRate } from '../../../common/enums';
import { User } from '../../users/entities/user.entity';

/**
 * Bang patients - ho so benh nhan, co the lien ket 1-1 voi tai khoan role patient (BR-07).
 * Cot id_card co UNIQUE constraint, dong thoi la index phuc vu tim kiem.
 * Chu so huu: module patients (TV3).
 */
@Entity('patients')
@Unique('uq_patients_patient_code', ['patientCode'])
@Unique('uq_patients_id_card', ['idCard'])
@Unique('uq_patients_user_id', ['userId'])
@Index('ix_patients_phone', ['phone'])
export class Patient {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Dang BN-YYYYMMDD-XXXX (BR-06). */
  @Column({ name: 'patient_code', type: 'varchar', length: 20 })
  patientCode!: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'fk_patients_user_id' })
  user?: User | null;

  @Column({ name: 'full_name', type: 'varchar', length: 150 })
  fullName!: string;

  @Column({ type: 'date', nullable: true })
  dob!: string | null;

  @Column({ type: 'varchar', length: 10, default: Gender.Other })
  gender!: Gender;

  @Column({ name: 'id_card', type: 'varchar', length: 20, nullable: true })
  idCard!: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  @Column({ type: 'text', nullable: true })
  address!: string | null;

  @Column({ name: 'blood_type', type: 'varchar', length: 5, nullable: true })
  bloodType!: BloodType | null;

  @Column({ name: 'allergy_note', type: 'text', nullable: true })
  allergyNote!: string | null;

  @Column({ name: 'insurance_code', type: 'varchar', length: 30, nullable: true })
  insuranceCode!: string | null;

  /** Ty le BHYT chi tra: 0 / 80 / 95 / 100 (BR-14). */
  @Column({ name: 'insurance_rate', type: 'smallint', default: InsuranceRate.None })
  insuranceRate!: InsuranceRate;

  @Column({ name: 'insurance_expiry', type: 'date', nullable: true })
  insuranceExpiry!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
