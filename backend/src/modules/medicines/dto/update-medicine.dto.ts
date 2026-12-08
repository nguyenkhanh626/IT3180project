import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateMedicineDto } from './create-medicine.dto';

export class UpdateMedicineDto extends PartialType(CreateMedicineDto) {
  @ApiPropertyOptional({ description: 'Ngừng kinh doanh bằng cách đặt false (BR-17)' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
