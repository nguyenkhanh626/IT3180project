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
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Medicine } from '../../medicines/entities/medicine.entity';
import { Prescription } from './prescription.entity';

/**
 * Bang prescription_details - tung dong thuoc cua don, unit_price la gia snapshot (BR-15).
 * Chu so huu: module prescriptions (TV4).
 */
@Entity('prescription_details')
@Unique('uq_prescription_details_prescription_medicine', ['prescriptionId', 'medicineId'])
@Index('ix_prescription_details_prescription_id', ['prescriptionId'])
export class PrescriptionDetail {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'prescription_id', type: 'uuid' })
  prescriptionId!: string;

  @ManyToOne(() => Prescription, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'prescription_id',
    foreignKeyConstraintName: 'fk_prescription_details_prescription_id',
  })
  prescription?: Prescription;

  @Column({ name: 'medicine_id', type: 'uuid' })
  medicineId!: string;

  @ManyToOne(() => Medicine, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'medicine_id',
    foreignKeyConstraintName: 'fk_prescription_details_medicine_id',
  })
  medicine?: Medicine;

  /** So luong theo don vi nho nhat cua thuoc (BR-10). */
  @Column({ type: 'integer' })
  quantity!: number;

  /** Lieu dung, vd. "2 vien/lan". */
  @Column({ type: 'varchar', length: 100, nullable: true })
  dosage!: string | null;

  @Column({ name: 'usage_note', type: 'text', nullable: true })
  usageNote!: string | null;

  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  unitPrice!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
