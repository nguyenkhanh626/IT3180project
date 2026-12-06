import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../../../common/enums';

/** Tai khoan tra ve cho man quan tri - khong bao gio chua password_hash. */
export class AdminUserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'letan3' })
  username!: string;

  @ApiProperty({ example: 'Le tan Ba' })
  fullName!: string;

  @ApiProperty({ nullable: true, example: 'letan3@hospital.local' })
  email!: string | null;

  @ApiProperty({ nullable: true, example: '0900000009' })
  phone!: string | null;

  @ApiProperty({ enum: Role })
  role!: Role;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

export class PaginatedUsersDto {
  @ApiProperty({ type: [AdminUserDto] })
  data!: AdminUserDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;
}
