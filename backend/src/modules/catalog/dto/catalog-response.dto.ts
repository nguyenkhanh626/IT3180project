import { ApiProperty } from '@nestjs/swagger';
import { ServiceType } from '../../../common/enums';

/** Chuyen khoa tra ve cho man quan tri va trang dat lich. */
export class SpecialtyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Noi tong quat' })
  name!: string;

  @ApiProperty({ nullable: true, example: 'Kham va dieu tri cac benh noi khoa tong quat.' })
  description!: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

/** Dich vu (bang gia) tra ve cho man quan tri va trang dat lich. */
export class ServiceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'NOI-KHAM' })
  code!: string;

  @ApiProperty({ example: 'Kham noi tong quat' })
  name!: string;

  @ApiProperty({ enum: ServiceType })
  type!: ServiceType;

  @ApiProperty({ format: 'uuid' })
  specialtyId!: string;

  @ApiProperty({ nullable: true, example: 'Noi tong quat' })
  specialtyName!: string | null;

  @ApiProperty({ example: 150000, description: 'Don gia VND (NUMERIC(12,0) -> number)' })
  price!: number;

  @ApiProperty({ example: false })
  insuranceCovered!: boolean;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

/** Mot ma benh ICD-10 rut gon cho o tim kiem. */
export class Icd10Dto {
  @ApiProperty({ example: 'J02.9' })
  code!: string;

  @ApiProperty({ example: 'Viem hong cap, khong xac dinh' })
  nameVi!: string;
}
