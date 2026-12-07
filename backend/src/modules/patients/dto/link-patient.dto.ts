import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Gender } from '../../../common/enums';
import { IsNotFutureDate } from './validators/is-not-future-date.validator';

export class LinkPatientDto {
  @ApiProperty({ example: '001095012345', description: 'CCCD đúng 12 chữ số' })
  @IsString()
  @Matches(/^\d{12}$/, { message: 'CCCD phải gồm đúng 12 chữ số' })
  idCard!: string;

  @ApiProperty({ example: '1995-05-20', description: 'Định dạng YYYY-MM-DD, không ở tương lai' })
  @IsNotFutureDate({ message: 'Ngày sinh không hợp lệ hoặc không được ở tương lai' })
  dob!: string;

  @ApiPropertyOptional({ example: 'Nguyễn Văn An', maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  fullName?: string;

  @ApiPropertyOptional({ enum: Gender, example: Gender.Male })
  @IsOptional()
  @IsEnum(Gender, { message: 'Giới tính phải là male, female hoặc other' })
  gender?: Gender;

  @ApiPropertyOptional({ example: '0912345678', description: 'SĐT đúng 10 chữ số' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{10}$/, { message: 'Số điện thoại phải gồm đúng 10 chữ số' })
  phone?: string;
}
