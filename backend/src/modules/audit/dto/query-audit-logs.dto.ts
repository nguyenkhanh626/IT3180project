import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { AuditAction } from '../../../common/enums';

/**
 * Tham so loc cho man xem audit log (TV1-13):
 * GET /audit-logs?entity=&action=&actorId=&entityId=&from=&to=&page=&limit=
 */
export class QueryAuditLogsDto extends PaginationDto {
  @ApiPropertyOptional({ example: 'invoices', description: 'Ten bang bi tac dong' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  entity?: string;

  @ApiPropertyOptional({ enum: AuditAction, description: 'Loai thao tac' })
  @IsOptional()
  @IsEnum(AuditAction, { message: 'Loai thao tac khong hop le' })
  action?: AuditAction;

  @ApiPropertyOptional({ format: 'uuid', description: 'Id nguoi thuc hien thao tac' })
  @IsOptional()
  @IsUUID('4', { message: 'actorId phai la uuid hop le' })
  actorId?: string;

  @ApiPropertyOptional({ example: '9b2f...', description: 'Id ban ghi bi tac dong' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  entityId?: string;

  @ApiPropertyOptional({ example: '2026-11-01', description: 'Tu ngay (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngay bat dau phai co dinh dang YYYY-MM-DD hop le',
  })
  @IsDateString({}, { message: 'Ngay bat dau phai co dinh dang YYYY-MM-DD hop le' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30', description: 'Den ngay (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngay ket thuc phai co dinh dang YYYY-MM-DD hop le',
  })
  @IsDateString({}, { message: 'Ngay ket thuc phai co dinh dang YYYY-MM-DD hop le' })
  to?: string;
}
