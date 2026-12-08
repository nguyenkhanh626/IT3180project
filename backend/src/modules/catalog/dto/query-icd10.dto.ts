import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class QueryIcd10Dto {
  @ApiProperty({
    example: 'viem hong',
    description: 'Tim theo ma hoac ten benh (khong dau), toi da 20 ket qua',
  })
  @IsString()
  @IsNotEmpty({ message: 'Vui long nhap tu khoa tim ma ICD-10' })
  @MaxLength(100)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  q!: string;
}
