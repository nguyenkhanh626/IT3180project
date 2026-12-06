import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Bang daily_counters - bo dem theo ngay de sinh so thu tu / ma BN / ma hoa don
 * khong bi trung (BR-05, BR-06). CounterService dung INSERT ... ON CONFLICT DO UPDATE
 * ... RETURNING value.
 *
 * key vi du: 'queue:<doctor_id>', 'patient_code', 'invoice_code'.
 * Bang dung chung nen dat o common/entities, chu so huu: TV1 (CounterService).
 */
@Entity('daily_counters')
export class DailyCounter {
  @PrimaryColumn({ type: 'date' })
  date!: string;

  @PrimaryColumn({ type: 'varchar', length: 100 })
  key!: string;

  @Column({ type: 'integer', default: 0 })
  value!: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
