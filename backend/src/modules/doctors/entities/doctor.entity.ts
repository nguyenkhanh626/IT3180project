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
import { Specialty } from '../../catalog/entities/specialty.entity';
import { User } from '../../users/entities/user.entity';

/**
 * Bang doctors - ho so bac si gan voi 1 tai khoan role doctor.
 * Chu so huu: module doctors (TV2).
 */
@Entity('doctors')
@Unique('uq_doctors_user_id', ['userId'])
@Unique('uq_doctors_license_number', ['licenseNumber'])
@Index('ix_doctors_specialty_id', ['specialtyId'])
export class Doctor {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'fk_doctors_user_id' })
  user?: User;

  @Column({ name: 'specialty_id', type: 'uuid' })
  specialtyId!: string;

  @ManyToOne(() => Specialty, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'specialty_id', foreignKeyConstraintName: 'fk_doctors_specialty_id' })
  specialty?: Specialty;

  @Column({ name: 'license_number', type: 'varchar', length: 50 })
  licenseNumber!: string;

  @Column({ type: 'text', nullable: true })
  bio!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
