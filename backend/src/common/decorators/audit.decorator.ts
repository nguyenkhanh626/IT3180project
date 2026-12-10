import { SetMetadata } from '@nestjs/common';
import { AuditAction } from '../enums';

/** Khoa metadata chua thong tin thao tac can ghi audit log. */
export const AUDIT_KEY = 'audit';

/** Tuy chon cho tung handler. */
export interface AuditOptions {
  /** Ten route param chua id ban ghi, mac dinh 'id' (vd. ':id/finalize'). */
  entityParam?: string;
  /**
   * Co truy van ban ghi truoc khi handler chay hay khong.
   * Mac dinh: true voi moi action tru CREATE_RECORD.
   */
  captureBefore?: boolean;
}

export interface AuditMetadata {
  action: AuditAction;
  entity?: string;
  options?: AuditOptions;
}

/**
 * Danh dau thao tac quan trong can ghi audit log (P1 - TV1-10).
 * AuditInterceptor doc metadata nay de ghi vao bang audit_logs.
 * Vi du: @Audit(AuditAction.FinalizeRecord, 'medical_records')
 */
export const Audit = (
  action: AuditAction,
  entity?: string,
  options?: AuditOptions,
): MethodDecorator => SetMetadata(AUDIT_KEY, { action, entity, options } satisfies AuditMetadata);
