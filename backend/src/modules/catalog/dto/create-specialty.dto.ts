import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSpecialtyDto {
  @ApiProperty({ example: 'Noi tong quat', description: 'Ten chuyen khoa duy nhat' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ example: 'Kham va dieu tri cac benh noi khoa tong quat.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ default: true, description: 'false = tam an chuyen khoa' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
