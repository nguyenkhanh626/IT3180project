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
import { ServiceType } from '../../../common/enums';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';
import { Specialty } from './specialty.entity';

/**
 * Bang services - danh muc dich vu (bang gia kham / xet nghiem / chan doan hinh anh).
 * Moi chuyen khoa co dung 1 dich vu loai consultation lam gia kham
 * (partial unique index ux_services_consultation_specialty).
 * Chu so huu: module catalog (TV1).
 */
@Entity('services')
@Unique('uq_services_code', ['code'])
@Index('ix_services_specialty_id', ['specialtyId'])
@Index('ux_services_consultation_specialty', ['specialtyId'], {
  unique: true,
  where: `"type" = '${ServiceType.Consultation}'`,
})
export class Service {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30 })
  code!: string;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ type: 'varchar', length: 20 })
  type!: ServiceType;

  @Column({ name: 'specialty_id', type: 'uuid' })
  specialtyId!: string;

  @ManyToOne(() => Specialty, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'specialty_id', foreignKeyConstraintName: 'fk_services_specialty_id' })
  specialty?: Specialty;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  price!: number;

  @Column({ name: 'insurance_covered', type: 'boolean', default: false })
  insuranceCovered!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
