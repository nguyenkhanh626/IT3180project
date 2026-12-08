import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export class CreateServiceDto {
  @ApiProperty({ example: 'NOI-KHAM', description: 'Ma dich vu duy nhat' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  code!: string;

  @ApiProperty({ example: 'Kham noi tong quat' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ enum: ServiceType, example: ServiceType.Consultation })
  @IsEnum(ServiceType, { message: 'Loai dich vu khong hop le' })
  type!: ServiceType;

  @ApiProperty({ format: 'uuid', description: 'Chuyen khoa so huu dich vu' })
  @IsUUID()
  specialtyId!: string;

  @ApiProperty({ example: 150000, description: 'Don gia VND (NUMERIC(12,0))' })
  @IsNumber({ maxDecimalPlaces: 0 }, { message: 'Don gia phai la so nguyen' })
  @Min(0)
  @Max(999_999_999_999)
  price!: number;

  @ApiPropertyOptional({ default: false, description: 'Dich vu co duoc BHYT chi tra hay khong' })
  @IsOptional()
  @IsBoolean()
  insuranceCovered?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
