import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { BloodType, Gender, InsuranceRate } from '../../../common/enums';
import { IsCalendarDate, IsNotFutureDate } from './validators/is-not-future-date.validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePatientDto {
  @ApiProperty({ example: 'Nguyễn Văn An', maxLength: 150 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'Họ tên không được để trống' })
  @MaxLength(150)
  fullName!: string;

  @ApiProperty({ example: '1995-05-20', description: 'Định dạng YYYY-MM-DD, không ở tương lai' })
  @IsNotFutureDate({ message: 'Ngày sinh không hợp lệ hoặc không được ở tương lai' })
  dob!: string;

  @ApiProperty({ enum: Gender, example: Gender.Male })
  @IsEnum(Gender, { message: 'Giới tính phải là male, female hoặc other' })
  gender!: Gender;

  @ApiProperty({ example: '001095012345', description: 'CCCD đúng 12 chữ số' })
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{12}$/, { message: 'CCCD phải gồm đúng 12 chữ số' })
  idCard!: string;

  @ApiProperty({ example: '0912345678', description: 'SĐT đúng 10 chữ số' })
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{10}$/, { message: 'Số điện thoại phải gồm đúng 10 chữ số' })
  phone!: string;

  @ApiPropertyOptional({ example: '123 Giải Phóng, Hai Bà Trưng, Hà Nội' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ enum: BloodType, example: BloodType.OPositive })
  @IsOptional()
  @IsEnum(BloodType, { message: 'Nhóm máu không hợp lệ' })
  bloodType?: BloodType;

  @ApiPropertyOptional({ example: 'Dị ứng Penicillin' })
  @IsOptional()
  @IsString()
  allergyNote?: string;

  @ApiPropertyOptional({ example: 'DN4010123456789' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(30)
  insuranceCode?: string;

  @ApiPropertyOptional({ enum: [0, 80, 95, 100], default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 80, 95, 100], {
    message: 'Mức hưởng BHYT chỉ nhận các giá trị 0, 80, 95 hoặc 100',
  })
  insuranceRate?: InsuranceRate;

  @ApiPropertyOptional({ example: '2027-12-31', description: 'Hạn thẻ BHYT (YYYY-MM-DD)' })
  @IsOptional()
  @IsCalendarDate({ message: 'Hạn thẻ BHYT phải có định dạng YYYY-MM-DD hợp lệ' })
  insuranceExpiry?: string;
}
