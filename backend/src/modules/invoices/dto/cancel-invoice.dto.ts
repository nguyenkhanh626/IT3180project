import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelInvoiceDto {
  @ApiProperty({ example: 'Bệnh nhân không mua thuốc tại quầy', maxLength: 500 })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Bắt buộc nhập lý do hủy hóa đơn' })
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    default: false,
    description: 'Nếu true sẽ hủy đơn thuốc và sinh lại hóa đơn không có thuốc',
  })
  @IsOptional()
  @IsBoolean()
  dropMedicines?: boolean = false;
}
