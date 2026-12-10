import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateServiceOrderResultDto {
  @ApiProperty({
    description: 'Kết quả cận lâm sàng dạng văn bản',
    example: 'Bạch cầu 8.2 G/L, Hồng cầu 4.8 T/L, Tiểu cầu 250 G/L - trong giới hạn bình thường',
  })
  @IsString()
  @IsNotEmpty()
  resultText!: string;
}
