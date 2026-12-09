import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BLOOD_PRESSURE_REGEX, VITAL_BOUNDS } from '../medical-record-utils';

export class UpdateMedicalRecordDto {
  @ApiPropertyOptional({ description: 'Chiều cao (cm), 30–250', example: 170 })
  @IsOptional()
  @IsNumber()
  @Min(VITAL_BOUNDS.heightCm.min)
  @Max(VITAL_BOUNDS.heightCm.max)
  heightCm?: number | null;

  @ApiPropertyOptional({ description: 'Cân nặng (kg), 1–300', example: 65 })
  @IsOptional()
  @IsNumber()
  @Min(VITAL_BOUNDS.weightKg.min)
  @Max(VITAL_BOUNDS.weightKg.max)
  weightKg?: number | null;

  @ApiPropertyOptional({ description: 'Nhiệt độ cơ thể (°C), 34–43', example: 36.8 })
  @IsOptional()
  @IsNumber()
  @Min(VITAL_BOUNDS.temperatureC.min)
  @Max(VITAL_BOUNDS.temperatureC.max)
  temperatureC?: number | null;

  @ApiPropertyOptional({ description: 'Nhịp tim (lần/phút), 30–220', example: 78 })
  @IsOptional()
  @IsInt()
  @Min(VITAL_BOUNDS.heartRate.min)
  @Max(VITAL_BOUNDS.heartRate.max)
  heartRate?: number | null;

  @ApiPropertyOptional({ description: 'Nhịp thở (lần/phút), 5–80', example: 18 })
  @IsOptional()
  @IsInt()
  @Min(VITAL_BOUNDS.respiratoryRate.min)
  @Max(VITAL_BOUNDS.respiratoryRate.max)
  respiratoryRate?: number | null;

  @ApiPropertyOptional({ description: 'Huyết áp dạng 120/80', example: '120/80' })
  @IsOptional()
  @IsString()
  @Matches(BLOOD_PRESSURE_REGEX, {
    message: 'Huyết áp phải đúng định dạng tâm thu/tâm trương (ví dụ: 120/80)',
  })
  bloodPressure?: string | null;

  @ApiPropertyOptional({ description: 'Huyết áp tâm thu (mmHg)', example: 120 })
  @IsOptional()
  @IsInt()
  @Min(VITAL_BOUNDS.systolicBp.min)
  @Max(VITAL_BOUNDS.systolicBp.max)
  systolicBp?: number | null;

  @ApiPropertyOptional({ description: 'Huyết áp tâm trương (mmHg)', example: 80 })
  @IsOptional()
  @IsInt()
  @Min(VITAL_BOUNDS.diastolicBp.min)
  @Max(VITAL_BOUNDS.diastolicBp.max)
  diastolicBp?: number | null;

  @ApiPropertyOptional({ description: 'Độ bão hòa oxy máu SpO2 (%), 50–100', example: 98 })
  @IsOptional()
  @IsInt()
  @Min(VITAL_BOUNDS.spo2.min)
  @Max(VITAL_BOUNDS.spo2.max)
  spo2?: number | null;

  @ApiPropertyOptional({ description: 'Triệu chứng lâm sàng' })
  @IsOptional()
  @IsString()
  symptoms?: string | null;

  @ApiPropertyOptional({ description: 'Tiền sử bệnh' })
  @IsOptional()
  @IsString()
  medicalHistory?: string | null;

  @ApiPropertyOptional({
    description: 'Mã bệnh ICD-10 (phải tồn tại trong bảng icd10)',
    example: 'J06.9',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  icd10Code?: string | null;

  @ApiPropertyOptional({ description: 'Ghi chú chẩn đoán' })
  @IsOptional()
  @IsString()
  diagnosisNote?: string | null;

  @ApiPropertyOptional({ description: 'Kết luận và dặn dò' })
  @IsOptional()
  @IsString()
  conclusion?: string | null;
}
