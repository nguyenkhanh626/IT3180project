import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class QueryPatientsDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Tìm theo tên bỏ dấu, SĐT, CCCD hoặc mã bệnh nhân',
    example: 'nguyen van',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  q?: string;
}
