import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsString, Matches } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { InvoiceStatus } from '../../../common/enums';

export class QueryInvoicesDto extends PaginationDto {
  @ApiPropertyOptional({ enum: InvoiceStatus })
  @IsOptional()
  @IsEnum(InvoiceStatus, { message: 'Trạng thái hóa đơn không hợp lệ' })
  status?: InvoiceStatus;

  @ApiPropertyOptional({ example: '2026-11-30', description: 'Lọc theo ngày (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngày lọc phải có định dạng YYYY-MM-DD hợp lệ',
  })
  @IsDateString({}, { message: 'Ngày lọc phải có định dạng YYYY-MM-DD hợp lệ' })
  date?: string;

  @ApiPropertyOptional({
    description: 'Tìm theo mã hóa đơn, tên, SĐT hoặc mã bệnh nhân',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  q?: string;
}
