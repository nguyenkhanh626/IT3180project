import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isIP } from 'node:net';
import { DataSource, Repository } from 'typeorm';
import { AuditAction } from '../../common/enums';
import { AuditLog } from './entities/audit-log.entity';

/**
 * Cac cot nhay cam khong duoc ghi nguyen van vao audit_logs.
 * So sanh ca camelCase lan snake_case de phu hop ca entity lan row tho tu DB.
 */
const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'password_hash',
  'tokenHash',
  'token_hash',
  'refreshToken',
  'refresh_token',
]);

/** Gia tri thay the cho cot nhay cam. */
const REDACTED = '[REDACTED]';

/**
 * Chi chup snapshot tren cac bang nghiep vu da biet. Nho whitelist nay ma
 * interceptor khong the bi dung de chay SQL tren bang tuy y (chong injection).
 */
const SNAPSHOT_TABLES = new Set([
  'appointments',
  'inventory_transactions',
  'invoices',
  'medical_records',
  'patients',
  'prescriptions',
  'users',
]);

export interface AuditEntry {
  userId: string | null;
  action: AuditAction;
  entity: string;
  entityId: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
}

/**
 * Ghi nhat ky thao tac quan trong vao bang audit_logs (TV1-10).
 *
 * Nguyen tac: moi loi khi ghi log (DB loi, du lieu khong serialize duoc, ip sai
 * dinh dang) chi duoc ghi warning, khong bao gio nem ra ngoai de khong lam hong
 * request chinh.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(AuditLog)
    private readonly auditLogRepo: Repository<AuditLog>,
  ) {}

  /** Ghi mot ban ghi audit log; khong nem loi ra ngoai. */
  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.auditLogRepo.save(
        this.auditLogRepo.create({
          userId: entry.userId,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId,
          before: this.toJsonRecord(entry.before),
          after: this.toJsonRecord(entry.after),
          ip: this.normalizeIp(entry.ip),
        }),
      );
    } catch (error) {
      this.logger.warn(
        `Khong ghi duoc audit log ${entry.action}/${entry.entity}: ${this.describeError(error)}`,
      );
    }
  }

  /**
   * Doc ban ghi theo id de lam du lieu before/after (chi bang trong whitelist).
   * Tra null khi bang khong duoc phep, khong co id hoac truy van loi.
   */
  async fetchSnapshot(
    entity: string | undefined,
    id: string | null | undefined,
  ): Promise<Record<string, unknown> | null> {
    if (!entity || !id || !SNAPSHOT_TABLES.has(entity)) {
      return null;
    }

    try {
      const rows: Array<Record<string, unknown>> = await this.dataSource.query(
        `SELECT * FROM "${entity}" WHERE id = $1 LIMIT 1`,
        [id],
      );
      return rows.length > 0 ? this.toJsonRecord(rows[0]) : null;
    } catch (error) {
      this.logger.warn(`Khong doc duoc snapshot ${entity}#${id}: ${this.describeError(error)}`);
      return null;
    }
  }

  /** Chuyen gia tri bat ky ve object JSONB an toan (che cot nhay cam, bo ky tu la). */
  toJsonRecord(value: unknown): Record<string, unknown> | null {
    if (value === null || value === undefined) {
      return null;
    }

    try {
      const plain: unknown = JSON.parse(
        JSON.stringify(value, (key, item) => (SENSITIVE_KEYS.has(key) ? REDACTED : item)),
      );
      if (plain === null) {
        return null;
      }
      if (typeof plain === 'object' && !Array.isArray(plain)) {
        return plain as Record<string, unknown>;
      }
      // Gia tri nguyen thuy (chuoi, so, boolean...) van duoc luu duoi dang JSONB.
      return { value: plain };
    } catch (error) {
      this.logger.warn(`Khong serialize duoc du lieu audit: ${this.describeError(error)}`);
      return null;
    }
  }

  /**
   * Chuan hoa IP ve dinh dang cot inet: lay IP dau tien cua x-forwarded-for,
   * bo port/zone id; tra null neu khong phai IPv4/IPv6 hop le.
   */
  normalizeIp(raw: string | null | undefined): string | null {
    if (!raw) {
      return null;
    }

    const first = raw.split(',')[0]?.trim();
    if (!first) {
      return null;
    }

    const candidate = first
      .split('%')[0]
      .replace(/^\[(.+)\](?::\d+)?$/, '$1')
      .replace(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/, '$1');

    return isIP(candidate) ? candidate : null;
  }

  private describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
