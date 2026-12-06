import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Bang icd10 - danh muc ma benh ICD-10 (seed 300-500 ma thong dung).
 * PK la ma code (varchar, vd. "J02.9"). Tim kiem khong dau dung ham f_unaccent().
 * Chu so huu: module catalog (TV1).
 */
@Entity('icd10')
export class Icd10 {
  @PrimaryColumn({ type: 'varchar', length: 10 })
  code!: string;

  @Column({ name: 'name_vi', type: 'varchar', length: 255 })
  nameVi!: string;
}
