import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class QuerySpecialtiesDto {
  @ApiPropertyOptional({ description: 'true = dang hoat dong, false = da an, bo trong = tat ca' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
