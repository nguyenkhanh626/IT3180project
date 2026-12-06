import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from '../../../common/transformers/numeric.transformer';

/**
 * Bang medicines - danh muc thuoc. unit la don vi nho nhat (vien, ong, ml) (BR-10).
 * Khong xoa cung, chi dat is_active = false (BR-17).
 * Chu so huu: module medicines (TV5).
 */
@Entity('medicines')
@Unique('uq_medicines_code', ['code'])
@Index('ix_medicines_name', ['name'])
@Index('ix_medicines_is_active', ['isActive'])
export class Medicine {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30 })
  code!: string;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ name: 'active_ingredient', type: 'varchar', length: 255, nullable: true })
  activeIngredient!: string | null;

  @Column({ type: 'varchar', length: 20 })
  unit!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: numericTransformer,
  })
  price!: number;

  @Column({ name: 'min_stock', type: 'integer', default: 0 })
  minStock!: number;

  @Column({ name: 'insurance_covered', type: 'boolean', default: false })
  insuranceCovered!: boolean;

  @Column({ type: 'varchar', length: 150, nullable: true })
  manufacturer!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  category!: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
