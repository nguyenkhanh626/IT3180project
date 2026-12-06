import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { InvoiceItemType } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Invoice } from './invoice.entity';

/**
 * Bang invoice_details - tung dong cua hoa don (kham / dich vu / thuoc).
 * ref_id tro toi service_orders.id hoac prescription_details.id (khong dat FK vi da hinh).
 * Chu so huu: module invoices (TV3).
 */
@Entity('invoice_details')
@Index('ix_invoice_details_invoice_id', ['invoiceId'])
export class InvoiceDetail {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'invoice_id', type: 'uuid' })
  invoiceId!: string;

  @ManyToOne(() => Invoice, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invoice_id', foreignKeyConstraintName: 'fk_invoice_details_invoice_id' })
  invoice?: Invoice;

  @Column({ name: 'item_type', type: 'varchar', length: 20 })
  itemType!: InvoiceItemType;

  @Column({ name: 'ref_id', type: 'uuid', nullable: true })
  refId!: string | null;

  @Column({ name: 'item_name', type: 'varchar', length: 255 })
  itemName!: string;

  @Column({ type: 'integer' })
  quantity!: number;

  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  unitPrice!: number;

  @Column({
    name: 'insurance_amount',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  insuranceAmount!: number;

  /** So tien benh nhan phai tra cho dong nay = quantity * unit_price - insurance_amount. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  amount!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
