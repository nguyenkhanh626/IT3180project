import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

/**
 * Sinh so tang dan theo ngay dua tren bang daily_counters:
 * - BR-05: so thu tu kham tang dan theo tung bac si trong ngay.
 * - BR-06: ma BN (BN-YYYYMMDD-XXXX), ma hoa don (HD-YYYYMMDD-XXXX).
 *
 * Dung INSERT ... ON CONFLICT DO UPDATE ... RETURNING de atomic,
 * nhieu request goi dong thoi van khong sinh trung so.
 */
@Injectable()
export class CounterService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Tang bo dem (date, key) them 1 va tra ve gia tri moi.
   * @param key vi du 'queue:<doctor_id>', 'patient_code', 'invoice_code'
   * @param date ngay dinh dang YYYY-MM-DD, mac dinh hom nay theo Asia/Ho_Chi_Minh
   * @param manager truyen vao khi goi trong transaction cua module khac
   */
  async next(key: string, date?: string, manager?: EntityManager): Promise<number> {
    const counterDate = date ?? this.today();
    const runner = manager ?? this.dataSource;

    const rows = await runner.query(
      `INSERT INTO daily_counters ("date", "key", "value")
       VALUES ($1, $2, 1)
       ON CONFLICT ("date", "key")
       DO UPDATE SET "value" = daily_counters."value" + 1, updated_at = now()
       RETURNING "value"`,
      [counterDate, key],
    );

    return Number((rows as Array<{ value: number | string }>)[0].value);
  }

  /** Ngay hien tai theo mui gio nghiep vu, dinh dang YYYY-MM-DD. */
  private today(): string {
    const tz = process.env.TZ ?? 'Asia/Ho_Chi_Minh';
    // en-CA cho ra dinh dang YYYY-MM-DD
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  }
}
