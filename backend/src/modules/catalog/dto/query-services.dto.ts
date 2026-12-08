import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { ServiceType } from '../../../common/enums';

export class QueryServicesDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Loc theo chuyen khoa' })
  @IsOptional()
  @IsUUID()
  specialtyId?: string;

  @ApiPropertyOptional({ enum: ServiceType, description: 'Loc theo loai dich vu' })
  @IsOptional()
  @IsEnum(ServiceType, { message: 'Loai dich vu khong hop le' })
  type?: ServiceType;

  @ApiPropertyOptional({ description: 'true = dang hoat dong, false = da an, bo trong = tat ca' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
