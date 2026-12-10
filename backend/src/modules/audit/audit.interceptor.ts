import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { from, Observable, switchMap, tap } from 'rxjs';
import { AUDIT_KEY, AuditMetadata } from '../../common/decorators/audit.decorator';
import { AuditAction } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AuditService } from './audit.service';

type AuditRequest = Request & { user?: AuthUser };

/**
 * Ghi audit log cho handler co gan @Audit(...) (P1 - TV1-10).
 *
 * - user_id: lay tu request.user (JwtAuthGuard gan vao).
 * - ip: uu tien x-forwarded-for, sau do request.ip.
 * - before: SELECT ban ghi theo route param :id TRUOC khi handler chay
 *   (bo qua voi CREATE_RECORD hoac khi route khong co id).
 * - after: ket qua handler tra ve; neu handler khong tra du lieu thi doc lai ban ghi.
 *
 * Viec ghi log chay nen (fire-and-forget): khong lam cham response va moi loi
 * deu bi AuditService nuot, khong lam hong request chinh.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const metadata = this.reflector.getAllAndOverride<AuditMetadata | undefined>(AUDIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const entity = metadata?.entity;
    if (!metadata || !entity) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<AuditRequest>();
    const entityId = this.resolveEntityId(request, metadata);
    const captureBefore =
      metadata.options?.captureBefore ?? metadata.action !== AuditAction.CreateRecord;

    const beforePromise =
      captureBefore && entityId
        ? this.auditService.fetchSnapshot(entity, entityId)
        : Promise.resolve(null);

    return from(beforePromise).pipe(
      switchMap((before) =>
        next.handle().pipe(
          tap((result) => {
            void this.writeLog(request, metadata, entityId, before, result);
          }),
        ),
      ),
    );
  }

  /** Ghi log bat dong bo, khong bao gio nem loi ra ngoai. */
  private async writeLog(
    request: AuditRequest,
    metadata: AuditMetadata,
    entityId: string | null,
    before: Record<string, unknown> | null,
    result: unknown,
  ): Promise<void> {
    try {
      const after =
        result === null || result === undefined
          ? await this.auditService.fetchSnapshot(metadata.entity, entityId)
          : result;

      await this.auditService.record({
        userId: request.user?.id ?? null,
        action: metadata.action,
        entity: metadata.entity ?? '',
        entityId,
        before,
        after,
        ip: this.resolveIp(request),
      });
    } catch (error) {
      this.logger.warn(
        `Bo qua audit log ${metadata.action}/${metadata.entity}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private resolveEntityId(request: AuditRequest, metadata: AuditMetadata): string | null {
    const paramName = metadata.options?.entityParam ?? 'id';
    const raw = request.params?.[paramName];
    const value = Array.isArray(raw) ? raw[0] : raw;
    return typeof value === 'string' && value.length > 0 ? value : null;
  }

  private resolveIp(request: AuditRequest): string | null {
    const header = request.headers['x-forwarded-for'];
    const forwarded = Array.isArray(header) ? header[0] : header;
    return forwarded ?? request.ip ?? null;
  }
}
