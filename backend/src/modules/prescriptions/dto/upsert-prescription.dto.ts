import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class UpsertPrescriptionItemDto {
  @ApiProperty({ description: 'ID thuốc trong danh mục', format: 'uuid' })
  @IsUUID()
  medicineId!: string;

  @ApiProperty({ description: 'Số lượng kê theo đơn vị nhỏ nhất (> 0)', example: 10 })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiPropertyOptional({ description: 'Liều dùng (vd. 1 viên/lần)', example: '1 viên/lần' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  dosage?: string | null;

  @ApiPropertyOptional({ description: 'Tần suất uống (vd. Ngày 2 lần)', example: 'Ngày 2 lần' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  frequency?: string | null;

  @ApiPropertyOptional({ description: 'Số ngày dùng thuốc', example: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  durationDays?: number | null;

  @ApiPropertyOptional({ description: 'Hướng dẫn sử dụng', example: 'Uống sau ăn sáng, tối' })
  @IsOptional()
  @IsString()
  instruction?: string | null;

  @ApiPropertyOptional({ description: 'Ghi chú cách dùng (tương đương instruction)' })
  @IsOptional()
  @IsString()
  usageNote?: string | null;
}

export class UpsertPrescriptionDto {
  @ApiPropertyOptional({ description: 'Lời dặn chung của bác sĩ trên đơn thuốc' })
  @IsOptional()
  @IsString()
  note?: string | null;

  @ApiProperty({ type: [UpsertPrescriptionItemDto], description: 'Danh sách dòng thuốc' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpsertPrescriptionItemDto)
  items!: UpsertPrescriptionItemDto[];
}
