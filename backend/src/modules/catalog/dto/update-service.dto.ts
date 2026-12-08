import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ServiceType } from '../../../common/enums';

/** Khong co xoa cung (BR-17): vo hieu hoa bang isActive = false. */
export class UpdateServiceDto {
  @ApiPropertyOptional({ example: 'NOI-KHAM' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  code?: string;

  @ApiPropertyOptional({ example: 'Kham noi tong quat' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ enum: ServiceType })
  @IsOptional()
  @IsEnum(ServiceType, { message: 'Loai dich vu khong hop le' })
  type?: ServiceType;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  specialtyId?: string;

  @ApiPropertyOptional({ example: 175000, description: 'Don gia VND (NUMERIC(12,0))' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 0 }, { message: 'Don gia phai la so nguyen' })
  @Min(0)
  @Max(999_999_999_999)
  price?: number;

  @ApiPropertyOptional({ description: 'Dich vu co duoc BHYT chi tra hay khong' })
  @IsOptional()
  @IsBoolean()
  insuranceCovered?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
