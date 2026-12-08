import { IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class CreateAppointmentDto {
  @IsUUID()
  doctorId!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'appointmentDate phải có định dạng YYYY-MM-DD',
  })
  appointmentDate!: string;

  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: 'startTime phải có định dạng HH:mm hoặc HH:mm:ss',
  })
  startTime!: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: 'endTime phải có định dạng HH:mm hoặc HH:mm:ss',
  })
  endTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsUUID()
  patientId?: string;
}
