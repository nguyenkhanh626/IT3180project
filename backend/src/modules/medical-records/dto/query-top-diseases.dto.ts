import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { DateRangeDto } from '../../../common/dto/date-range.dto';

export class QueryTopDiseasesDto extends DateRangeDto {
  @ApiPropertyOptional({
    description: 'Số bệnh tối đa cần thống kê',
    example: 10,
    minimum: 1,
    maximum: 50,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;
}
