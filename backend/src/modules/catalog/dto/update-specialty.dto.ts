import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Khong co xoa cung (BR-17): vo hieu hoa bang isActive = false. */
export class UpdateSpecialtyDto {
  @ApiPropertyOptional({ example: 'Noi tong quat' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ example: 'Kham va dieu tri cac benh noi khoa tong quat.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'true = dang hoat dong, false = tam an' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
