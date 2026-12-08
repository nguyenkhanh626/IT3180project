import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateDoctorDto {
  @IsUUID()
  @IsNotEmpty()
  userId!: string;

  @IsUUID()
  @IsNotEmpty()
  specialtyId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  licenseNumber!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string | null;
}
