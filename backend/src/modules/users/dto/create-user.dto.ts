import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../../common/enums';

/** Vai tro duoc phep tao/sua trong man quan tri; patient do TV3 xu ly qua dang ky. */
export const STAFF_ROLES: Role[] = [Role.Admin, Role.Receptionist, Role.Doctor, Role.Pharmacist];

export class CreateUserDto {
  @ApiProperty({ example: 'letan3', description: 'Ten dang nhap duy nhat' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  username!: string;

  @ApiProperty({ example: 'Demo@123', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @ApiProperty({ example: 'Le tan Ba' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fullName!: string;

  @ApiPropertyOptional({ example: 'letan3@hospital.local' })
  @IsOptional()
  @IsEmail()
  @MaxLength(150)
  email?: string;

  @ApiPropertyOptional({ example: '0900000009' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiProperty({ enum: STAFF_ROLES, example: Role.Receptionist })
  @IsEnum(Role)
  role!: Role;
}
