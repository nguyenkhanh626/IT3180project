import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { AUDIT_KEY, AuditMetadata } from '../decorators/audit.decorator';

/**
 * Ghi audit log cho handler co gan @Audit(...) (P1 - TV1-10).
 *
 * Hien tai moi la khung: doc metadata de cac module co the gan decorator truoc.
 * Khi trien khai TV1-10 se bo sung ghi bang audit_logs: user_id, action, entity,
 * entity_id, before/after (JSONB), ip.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.get<AuditMetadata | undefined>(AUDIT_KEY, context.getHandler());
    // TODO(TV1-10): luu audit log dua tren metadata sau khi handler hoan tat.
    void metadata;
    return next.handle();
  }
}
