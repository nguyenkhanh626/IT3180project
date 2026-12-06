import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, Min } from 'class-validator';
import { PaymentMethod } from '../../../common/enums';

export class PayInvoiceDto {
  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.Cash })
  @IsEnum(PaymentMethod, {
    message: 'Phương thức thanh toán phải là cash hoặc transfer',
  })
  method!: PaymentMethod;

  @ApiProperty({ example: 150000, minimum: 0 })
  @Type(() => Number)
  @IsNumber({}, { message: 'Số tiền thanh toán phải là số hợp lệ' })
  @Min(0, { message: 'Số tiền thanh toán không được âm' })
  amount!: number;
}
