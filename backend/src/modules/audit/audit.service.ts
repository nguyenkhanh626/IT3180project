import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isIP } from 'node:net';
import {
  Between,
  DataSource,
  FindOperator,
  FindOptionsWhere,
  LessThan,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { AuditAction } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import {
  AuditActorDto,
  AuditLogItemDto,
  PaginatedAuditLogsDto,
} from './dto/audit-log-response.dto';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto';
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
 * Mui gio nghiep vu Asia/Ho_Chi_Minh la UTC+7 co dinh (khong co DST) nen co the
 * doi ngay YYYY-MM-DD sang moc thoi gian tuyet doi ma khong can ham AT TIME ZONE
 * tren tung dong - nho vay Postgres van dung duoc index ix_audit_logs_created_at.
 */
const ICT_OFFSET = '+07:00';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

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
   * Danh sach nhat ky thao tac cho man quan tri (TV1-13): loc theo entity, action,
   * nguoi thuc hien, id ban ghi va khoang thoi gian, sap xep moi nhat truoc.
   */
  async findAll(query: QueryAuditLogsDto): Promise<PaginatedAuditLogsDto> {
    const where: FindOptionsWhere<AuditLog> = {};
    if (query.entity) {
      where.entity = query.entity;
    }
    if (query.action) {
      where.action = query.action;
    }
    if (query.actorId) {
      where.userId = query.actorId;
    }
    if (query.entityId) {
      where.entityId = query.entityId;
    }

    const createdAt = this.resolveCreatedAtRange(query.from, query.to);
    if (createdAt) {
      where.createdAt = createdAt;
    }

    const [logs, total] = await this.auditLogRepo.findAndCount({
      where,
      // Chi de lay thong tin nguoi thuc hien; DTO chi map 4 truong an toan.
      relations: { user: true },
      order: { createdAt: 'DESC' },
      skip: query.skip,
      take: query.limit,
    });

    return {
      data: logs.map((log) => this.toItemDto(log)),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: query.limit > 0 ? Math.ceil(total / query.limit) : 0,
      },
    };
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

  /**
   * Doi khoang ngay YYYY-MM-DD (gio nghiep vu) thanh dieu kien tren cot created_at.
   * `to` duoc hieu la het ngay do (tinh ca 23:59:59.999).
   */
  private resolveCreatedAtRange(from?: string, to?: string): FindOperator<Date> | undefined {
    const start = from ? this.startOfIctDay(from) : null;
    const endExclusive = to ? new Date(this.startOfIctDay(to).getTime() + ONE_DAY_MS) : null;

    if (start && endExclusive && start.getTime() >= endExclusive.getTime()) {
      throw AppError.badRequest(
        ErrorCodes.INVALID_DATE_RANGE,
        'Khoang thoi gian khong hop le: from phai nho hon hoac bang to.',
      );
    }
    if (start && endExclusive) {
      return Between(start, new Date(endExclusive.getTime() - 1));
    }
    if (start) {
      return MoreThanOrEqual(start);
    }
    if (endExclusive) {
      return LessThan(endExclusive);
    }
    return undefined;
  }

  /** Moc 00:00:00 cua ngay YYYY-MM-DD theo gio Asia/Ho_Chi_Minh. */
  private startOfIctDay(date: string): Date {
    const parsed = new Date(`${date}T00:00:00${ICT_OFFSET}`);
    if (Number.isNaN(parsed.getTime())) {
      throw AppError.badRequest(ErrorCodes.INVALID_DATE_RANGE, 'Ngay loc khong hop le.');
    }
    return parsed;
  }

  /** Map entity -> DTO, chi lay cac truong an toan cua nguoi thuc hien. */
  private toItemDto(log: AuditLog): AuditLogItemDto {
    const actor: AuditActorDto | null = log.user
      ? {
          id: log.user.id,
          username: log.user.username,
          fullName: log.user.fullName,
          role: log.user.role,
        }
      : null;

    return {
      id: log.id,
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
      userId: log.userId,
      actor,
      ip: log.ip,
      createdAt: log.createdAt,
      before: log.before,
      after: log.after,
    };
  }

  private describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
