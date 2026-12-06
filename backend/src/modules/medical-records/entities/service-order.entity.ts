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
import { ServiceOrderStatus } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Service } from '../../catalog/entities/service.entity';
import { MedicalRecord } from './medical-record.entity';

/**
 * Bang service_orders - chi dinh can lam sang (P2). unit_price la gia snapshot (BR-15).
 * Chu so huu: module medical-records (TV4).
 */
@Entity('service_orders')
@Index('ix_service_orders_medical_record_id', ['medicalRecordId'])
export class ServiceOrder {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'medical_record_id', type: 'uuid' })
  medicalRecordId!: string;

  @ManyToOne(() => MedicalRecord, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'medical_record_id',
    foreignKeyConstraintName: 'fk_service_orders_medical_record_id',
  })
  medicalRecord?: MedicalRecord;

  @Column({ name: 'service_id', type: 'uuid' })
  serviceId!: string;

  @ManyToOne(() => Service, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'service_id', foreignKeyConstraintName: 'fk_service_orders_service_id' })
  service?: Service;

  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  unitPrice!: number;

  @Column({ type: 'varchar', length: 20, default: ServiceOrderStatus.Ordered })
  status!: ServiceOrderStatus;

  @Column({ name: 'result_text', type: 'text', nullable: true })
  resultText!: string | null;

  @Column({ name: 'performed_at', type: 'timestamptz', nullable: true })
  performedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
