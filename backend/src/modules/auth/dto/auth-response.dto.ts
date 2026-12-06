import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../../../common/enums';

export class AuthUserDto {
  @ApiProperty({ description: 'Id tai khoan' })
  id!: string;

  @ApiProperty({ description: 'Ten dang nhap' })
  username!: string;

  @ApiProperty({ description: 'Ho ten day du' })
  fullName!: string;

  @ApiProperty({ description: 'Email', nullable: true, required: false })
  email!: string | null;

  @ApiProperty({ description: 'So dien thoai', nullable: true, required: false })
  phone!: string | null;

  @ApiProperty({ description: 'Vai tro', enum: Role })
  role!: Role;

  @ApiProperty({
    description: 'Id ho so benh nhan (chi co khi role patient da lien ket ho so)',
    nullable: true,
    required: false,
  })
  patientId!: string | null;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'Access token (het han sau 15 phut)' })
  accessToken!: string;

  @ApiProperty({ description: 'Refresh token (het han sau 7 ngay)' })
  refreshToken!: string;

  @ApiProperty({ description: 'Thong tin nguoi dung', type: AuthUserDto })
  user!: AuthUserDto;
}
