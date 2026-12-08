import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ImportInventoryItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  medicineId!: string;

  @ApiProperty({ example: 'LOT-2026-01', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  batchNo!: string;

  @ApiProperty({ example: '2027-12-31', description: 'Hạn dùng YYYY-MM-DD (phải sau hôm nay)' })
  @IsDateString()
  expiryDate!: string;

  @ApiProperty({ example: 100, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiProperty({ example: 1200, minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  importPrice!: number;
}

export class ImportInventoryDto {
  @ApiPropertyOptional({ example: 'Công ty Dược Hậu Giang', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  supplier?: string;

  @ApiProperty({ type: [ImportInventoryItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ImportInventoryItemDto)
  items!: ImportInventoryItemDto[];
}
