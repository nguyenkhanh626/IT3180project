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
import { Medicine } from './medicine.entity';

/**
 * Bang medicine_batches - lo thuoc nhap kho, xuat kho theo FEFO (BR-11).
 * Index ix_medicine_batches_fefo chi gom lo con hang, phuc vu truy van lo het han truoc.
 * Chu so huu: module medicines (TV5).
 */
@Entity('medicine_batches')
@Unique('uq_medicine_batches_medicine_batch_no', ['medicineId', 'batchNo'])
@Index('ix_medicine_batches_fefo', ['medicineId', 'expiryDate'], {
  where: '"quantity_remaining" > 0',
})
export class MedicineBatch {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'medicine_id', type: 'uuid' })
  medicineId!: string;

  @ManyToOne(() => Medicine, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'medicine_id', foreignKeyConstraintName: 'fk_medicine_batches_medicine_id' })
  medicine?: Medicine;

  @Column({ name: 'batch_no', type: 'varchar', length: 50 })
  batchNo!: string;

  @Column({ name: 'expiry_date', type: 'date' })
  expiryDate!: string;

  @Column({
    name: 'import_price',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  importPrice!: number;

  @Column({ name: 'quantity_initial', type: 'integer' })
  quantityInitial!: number;

  @Column({ name: 'quantity_remaining', type: 'integer' })
  quantityRemaining!: number;

  @CreateDateColumn({ name: 'imported_at', type: 'timestamptz' })
  importedAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
