import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';

export const VITAL_BOUNDS = {
  temperatureC: { min: 34, max: 43 },
  heartRate: { min: 30, max: 220 },
  heightCm: { min: 30, max: 250 },
  weightKg: { min: 1, max: 300 },
  respiratoryRate: { min: 5, max: 80 },
  spo2: { min: 50, max: 100 },
  systolicBp: { min: 50, max: 300 },
  diastolicBp: { min: 30, max: 200 },
} as const;

export const BLOOD_PRESSURE_REGEX = /^\d{2,3}\/\d{2,3}$/;

export interface VitalSignsInput {
  heightCm?: number | null;
  weightKg?: number | null;
  temperatureC?: number | null;
  heartRate?: number | null;
  respiratoryRate?: number | null;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  bloodPressure?: string | null;
  spo2?: number | null;
}

/**
 * Tính chỉ số BMI làm tròn 1 chữ số thập phân (BR-09).
 * BMI = weightKg / (heightM)^2.
 */
export function calculateBmi(weightKg?: number | null, heightCm?: number | null): number | null {
  if (weightKg === null || weightKg === undefined || heightCm === null || heightCm === undefined) {
    return null;
  }
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
    return null;
  }
  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  return Math.round(raw * 10) / 10;
}

/**
 * Parse chuỗi huyết áp dạng "120/80" sang systolicBp và diastolicBp.
 */
export function parseBloodPressure(value: string): { systolicBp: number; diastolicBp: number } {
  const trimmed = value.trim();
  if (!BLOOD_PRESSURE_REGEX.test(trimmed)) {
    throw AppError.badRequest(
      ErrorCodes.VALIDATION_ERROR,
      'Huyết áp phải đúng định dạng tâm thu/tâm trương (ví dụ: 120/80).',
    );
  }

  const [sysStr, diaStr] = trimmed.split('/');
  const systolicBp = Number(sysStr);
  const diastolicBp = Number(diaStr);

  if (
    systolicBp < VITAL_BOUNDS.systolicBp.min ||
    systolicBp > VITAL_BOUNDS.systolicBp.max ||
    diastolicBp < VITAL_BOUNDS.diastolicBp.min ||
    diastolicBp > VITAL_BOUNDS.diastolicBp.max ||
    systolicBp <= diastolicBp
  ) {
    throw AppError.badRequest(
      ErrorCodes.VALIDATION_ERROR,
      'Giá trị huyết áp không hợp lệ (tâm thu 50-300, tâm trương 30-200 và tâm thu > tâm trương).',
    );
  }

  return { systolicBp, diastolicBp };
}

export function formatBloodPressure(
  systolicBp?: number | null,
  diastolicBp?: number | null,
): string | null {
  if (
    systolicBp === null ||
    systolicBp === undefined ||
    diastolicBp === null ||
    diastolicBp === undefined
  ) {
    return null;
  }
  return `${systolicBp}/${diastolicBp}`;
}

function assertInRange(
  value: number | null | undefined,
  min: number,
  max: number,
  label: string,
  unit: string,
  integerOnly = false,
): void {
  if (value === null || value === undefined) {
    return;
  }
  if (!Number.isFinite(value) || (integerOnly && !Number.isInteger(value))) {
    throw AppError.badRequest(ErrorCodes.VALIDATION_ERROR, `${label} không hợp lệ.`);
  }
  if (value < min || value > max) {
    throw AppError.badRequest(
      ErrorCodes.VALIDATION_ERROR,
      `${label} phải nằm trong khoảng ${min}–${max}${unit ? ` ${unit}` : ''}.`,
    );
  }
}

/**
 * Validate toàn bộ giá trị biên của sinh hiệu (TV4-02).
 */
export function validateVitalSigns(vitals: VitalSignsInput): void {
  assertInRange(
    vitals.temperatureC,
    VITAL_BOUNDS.temperatureC.min,
    VITAL_BOUNDS.temperatureC.max,
    'Nhiệt độ',
    '°C',
  );
  assertInRange(
    vitals.heartRate,
    VITAL_BOUNDS.heartRate.min,
    VITAL_BOUNDS.heartRate.max,
    'Nhịp tim',
    'lần/phút',
    true,
  );
  assertInRange(
    vitals.heightCm,
    VITAL_BOUNDS.heightCm.min,
    VITAL_BOUNDS.heightCm.max,
    'Chiều cao',
    'cm',
  );
  assertInRange(
    vitals.weightKg,
    VITAL_BOUNDS.weightKg.min,
    VITAL_BOUNDS.weightKg.max,
    'Cân nặng',
    'kg',
  );
  assertInRange(
    vitals.respiratoryRate,
    VITAL_BOUNDS.respiratoryRate.min,
    VITAL_BOUNDS.respiratoryRate.max,
    'Nhịp thở',
    'lần/phút',
    true,
  );
  assertInRange(vitals.spo2, VITAL_BOUNDS.spo2.min, VITAL_BOUNDS.spo2.max, 'SpO2', '%', true);

  if (vitals.bloodPressure !== undefined && vitals.bloodPressure !== null) {
    if (vitals.bloodPressure.trim() !== '') {
      parseBloodPressure(vitals.bloodPressure);
    }
  }

  assertInRange(
    vitals.systolicBp,
    VITAL_BOUNDS.systolicBp.min,
    VITAL_BOUNDS.systolicBp.max,
    'Huyết áp tâm thu',
    'mmHg',
    true,
  );
  assertInRange(
    vitals.diastolicBp,
    VITAL_BOUNDS.diastolicBp.min,
    VITAL_BOUNDS.diastolicBp.max,
    'Huyết áp tâm trương',
    'mmHg',
    true,
  );

  if (
    vitals.systolicBp !== null &&
    vitals.systolicBp !== undefined &&
    vitals.diastolicBp !== null &&
    vitals.diastolicBp !== undefined &&
    vitals.systolicBp <= vitals.diastolicBp
  ) {
    throw AppError.badRequest(
      ErrorCodes.VALIDATION_ERROR,
      'Huyết áp tâm thu phải lớn hơn huyết áp tâm trương.',
    );
  }
}
