import { SetMetadata } from '@nestjs/common';
import { AuditAction } from '../enums';

/** Khoa metadata chua thong tin thao tac can ghi audit log. */
export const AUDIT_KEY = 'audit';

export interface AuditMetadata {
  action: AuditAction;
  entity?: string;
}

/**
 * Danh dau thao tac quan trong can ghi audit log (P1 - TV1-10).
 * AuditInterceptor doc metadata nay de ghi vao bang audit_logs.
 * Vi du: @Audit(AuditAction.FinalizeRecord, 'medical_records')
 */
export const Audit = (action: AuditAction, entity?: string): MethodDecorator =>
  SetMetadata(AUDIT_KEY, { action, entity } satisfies AuditMetadata);
