import { IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class CreateWalkInDto {
  @IsUUID()
  patientId!: string;

  @IsUUID()
  doctorId!: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'appointmentDate phải có định dạng YYYY-MM-DD',
  })
  appointmentDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
