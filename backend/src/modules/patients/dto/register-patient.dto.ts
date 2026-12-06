import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Gender } from '../../../common/enums';
import { IsNotFutureDate } from './validators/is-not-future-date.validator';

export class RegisterPatientDto {
  @ApiProperty({ example: 'nguyenvanan', minLength: 3, maxLength: 50 })
  @IsString()
  @IsNotEmpty({ message: 'Tên đăng nhập không được để trống' })
  @MinLength(3, { message: 'Tên đăng nhập phải có ít nhất 3 ký tự' })
  @MaxLength(50)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message: 'Tên đăng nhập chỉ gồm chữ cái, số và các ký tự . _ -',
  })
  username!: string;

  @ApiProperty({ example: 'Demo@123', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  password!: string;

  @ApiProperty({ example: 'Nguyễn Văn An', maxLength: 150 })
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
  @IsString()
  @Matches(/^\d{12}$/, { message: 'CCCD phải gồm đúng 12 chữ số' })
  idCard!: string;

  @ApiProperty({ example: '0912345678', description: 'SĐT đúng 10 chữ số' })
  @IsString()
  @Matches(/^\d{10}$/, { message: 'Số điện thoại phải gồm đúng 10 chữ số' })
  phone!: string;
}
