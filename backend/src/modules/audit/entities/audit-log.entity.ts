import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AuditAction } from '../../../common/enums';
import { User } from '../../users/entities/user.entity';

/**
 * Bang audit_logs - nhat ky thao tac quan trong (P1, TV1-10).
 * entity_id de varchar vi co bang khoa khong phai uuid (vd. icd10.code).
 * Chu so huu: module audit (TV1).
 */
@Entity('audit_logs')
@Index('ix_audit_logs_entity', ['entity', 'entityId'])
@Index('ix_audit_logs_created_at', ['createdAt'])
@Index('ix_audit_logs_user_id', ['userId'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'fk_audit_logs_user_id' })
  user?: User | null;

  @Column({ type: 'varchar', length: 50 })
  action!: AuditAction;

  @Column({ type: 'varchar', length: 50 })
  entity!: string;

  @Column({ name: 'entity_id', type: 'varchar', length: 64, nullable: true })
  entityId!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  before!: Record<string, unknown> | null;

  @Column({ type: 'jsonb', nullable: true })
  after!: Record<string, unknown> | null;

  @Column({ type: 'inet', nullable: true })
  ip!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
