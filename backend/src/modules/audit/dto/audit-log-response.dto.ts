import { ApiProperty } from '@nestjs/swagger';
import { AuditAction, Role } from '../../../common/enums';

/** Nguoi thuc hien thao tac - chi tra ve cac truong an toan cua users. */
export class AuditActorDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'letan1' })
  username!: string;

  @ApiProperty({ example: 'Le tan Mot' })
  fullName!: string;

  @ApiProperty({ enum: Role })
  role!: Role;
}

/** Mot ban ghi nhat ky thao tac (audit_logs) tra ve cho man quan tri. */
export class AuditLogItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: AuditAction })
  action!: AuditAction;

  @ApiProperty({ example: 'invoices' })
  entity!: string;

  @ApiProperty({ nullable: true, example: '3f1c...' })
  entityId!: string | null;

  @ApiProperty({ nullable: true, format: 'uuid' })
  userId!: string | null;

  @ApiProperty({
    type: AuditActorDto,
    nullable: true,
    description: 'Null khi tai khoan thuc hien da bi xoa (audit van giu lai)',
  })
  actor!: AuditActorDto | null;

  @ApiProperty({ nullable: true, example: '203.0.113.7' })
  ip!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: Object, nullable: true })
  before!: Record<string, unknown> | null;

  @ApiProperty({ type: Object, nullable: true })
  after!: Record<string, unknown> | null;
}

export class AuditLogMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  totalPages!: number;
}

export class PaginatedAuditLogsDto {
  @ApiProperty({ type: [AuditLogItemDto] })
  data!: AuditLogItemDto[];

  @ApiProperty({ type: AuditLogMetaDto })
  meta!: AuditLogMetaDto;
}
