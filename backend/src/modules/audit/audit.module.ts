import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogsController } from './audit-logs.controller';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';
import { AuditLog } from './entities/audit-log.entity';

/**
 * Module audit (TV1-10, TV1-13): ghi nhat ky thao tac quan trong vao bang audit_logs
 * va cung cap API doc nhat ky cho admin.
 *
 * AuditInterceptor duoc dang ky toan cuc qua APP_INTERCEPTOR; no chi lam viec voi
 * cac handler co gan @Audit(...) nen khong anh huong route khac.
 */
@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  controllers: [AuditLogsController],
  providers: [AuditService, { provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
  exports: [AuditService],
})
export class AuditModule {}
