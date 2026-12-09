import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateMedicalRecordDto {
  @ApiProperty({
    description: 'ID lịch hẹn cần bắt đầu khám (phải ở trạng thái checked_in)',
    format: 'uuid',
  })
  @IsUUID()
  appointmentId!: string;
}
