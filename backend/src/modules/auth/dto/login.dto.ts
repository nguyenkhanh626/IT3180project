import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ description: 'Ten dang nhap', example: 'admin' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  username!: string;

  @ApiProperty({ description: 'Mat khau', example: 'Demo@123' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  password!: string;
}
