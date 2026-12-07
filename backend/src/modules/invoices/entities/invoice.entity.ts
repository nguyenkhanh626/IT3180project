import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { InvoiceStatus, PaymentMethod } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Appointment } from '../../appointments/entities/appointment.entity';
import { User } from '../../users/entities/user.entity';
import { InvoiceDetail } from './invoice-detail.entity';

/**
 * Bang invoices - hoa don cua 1 luot kham. Partial unique index
 * ux_invoices_active_appointment dam bao moi luot kham chi co 1 hoa don chua huy.
 * Chu so huu: module invoices (TV3).
 */
@Entity('invoices')
@Unique('uq_invoices_invoice_code', ['invoiceCode'])
@Index('ix_invoices_status', ['status'])
@Index('ix_invoices_paid_at', ['paidAt'])
@Index('ix_invoices_appointment_id', ['appointmentId'])
@Index('ux_invoices_active_appointment', ['appointmentId'], {
  unique: true,
  where: `"status" <> '${InvoiceStatus.Cancelled}'`,
})
export class Invoice {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Dang HD-YYYYMMDD-XXXX (BR-06). */
  @Column({ name: 'invoice_code', type: 'varchar', length: 20 })
  invoiceCode!: string;

  @Column({ name: 'appointment_id', type: 'uuid' })
  appointmentId!: string;

  @ManyToOne(() => Appointment, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'appointment_id', foreignKeyConstraintName: 'fk_invoices_appointment_id' })
  appointment?: Appointment;

  @Column({ type: 'varchar', length: 20, default: InvoiceStatus.Issued })
  status!: InvoiceStatus;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  subtotal!: number;

  @Column({
    name: 'insurance_amount',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  insuranceAmount!: number;

  @Column({
    name: 'total_amount',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  totalAmount!: number;

  @Column({ name: 'payment_method', type: 'varchar', length: 10, nullable: true })
  paymentMethod!: PaymentMethod | null;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt!: Date | null;

  @Column({ name: 'cashier_id', type: 'uuid', nullable: true })
  cashierId!: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'cashier_id', foreignKeyConstraintName: 'fk_invoices_cashier_id' })
  cashier?: User | null;

  @OneToMany(() => InvoiceDetail, (detail) => detail.invoice)
  details?: InvoiceDetail[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
