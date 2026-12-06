import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { InventoryReferenceType, InventoryTransactionType } from '../../../common/enums';
import { MedicineBatch } from '../../medicines/entities/medicine-batch.entity';
import { User } from '../../users/entities/user.entity';

/**
 * Bang inventory_transactions - so cai kho. Chi duoc them, khong sua, khong xoa.
 * Chu so huu: module inventory (TV5).
 */
@Entity('inventory_transactions')
@Index('ix_inventory_transactions_batch_id', ['batchId'])
@Index('ix_inventory_transactions_reference', ['referenceType', 'referenceId'])
@Index('ix_inventory_transactions_created_at', ['createdAt'])
export class InventoryTransaction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'batch_id', type: 'uuid' })
  batchId!: string;

  @ManyToOne(() => MedicineBatch, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'batch_id', foreignKeyConstraintName: 'fk_inventory_transactions_batch_id' })
  batch?: MedicineBatch;

  @Column({ type: 'varchar', length: 20 })
  type!: InventoryTransactionType;

  /** Duong voi nhap kho, am voi cap phat. */
  @Column({ type: 'integer' })
  quantity!: number;

  @Column({ name: 'reference_type', type: 'varchar', length: 30, nullable: true })
  referenceType!: InventoryReferenceType | null;

  @Column({ name: 'reference_id', type: 'uuid', nullable: true })
  referenceId!: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({
    name: 'created_by',
    foreignKeyConstraintName: 'fk_inventory_transactions_created_by',
  })
  createdByUser?: User | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
