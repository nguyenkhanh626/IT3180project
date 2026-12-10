import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class CreateServiceOrdersDto {
  @ApiProperty({
    description: 'Danh sách ID dịch vụ cận lâm sàng (chỉ loại lab hoặc imaging)',
    type: [String],
    format: 'uuid',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  serviceIds!: string[];
}
