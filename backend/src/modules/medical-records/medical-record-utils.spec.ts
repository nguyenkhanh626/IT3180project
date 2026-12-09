import { HttpStatus } from '@nestjs/common';
import { ErrorCodes } from '../../common/errors/error-codes';
import {
  calculateBmi,
  formatBloodPressure,
  parseBloodPressure,
  validateVitalSigns,
} from './medical-record-utils';

describe('medical-record-utils (TV4-02)', () => {
  describe('calculateBmi (BR-09)', () => {
    it('tính đúng BMI và làm tròn 1 chữ số thập phân', () => {
      expect(calculateBmi(65, 170)).toBe(22.5);
      expect(calculateBmi(70, 175)).toBe(22.9);
      expect(calculateBmi(50, 160)).toBe(19.5);
      expect(calculateBmi(60, 150)).toBe(26.7);
    });

    it('trả về null khi thiếu cân nặng hoặc chiều cao hoặc <= 0', () => {
      expect(calculateBmi(null, 170)).toBeNull();
      expect(calculateBmi(65, null)).toBeNull();
      expect(calculateBmi(undefined, 170)).toBeNull();
      expect(calculateBmi(0, 170)).toBeNull();
      expect(calculateBmi(65, 0)).toBeNull();
      expect(calculateBmi(-5, 170)).toBeNull();
    });
  });

  describe('parseBloodPressure & formatBloodPressure', () => {
    it('parse đúng định dạng tâm thu/tâm trương (120/80)', () => {
      expect(parseBloodPressure('120/80')).toEqual({ systolicBp: 120, diastolicBp: 80 });
      expect(parseBloodPressure(' 90/60 ')).toEqual({ systolicBp: 90, diastolicBp: 60 });
    });

    it('từ chối định dạng sai hoặc tâm thu <= tâm trương', () => {
      for (const bad of ['120-80', '120', 'abc/def', '120/80/90', '80/120', '100/100', '40/30']) {
        expect(() => parseBloodPressure(bad)).toThrow();
      }
    });

    it('format đúng chuỗi huyết áp', () => {
      expect(formatBloodPressure(120, 80)).toBe('120/80');
      expect(formatBloodPressure(120, null)).toBeNull();
      expect(formatBloodPressure(null, 80)).toBeNull();
    });
  });

  describe('validateVitalSigns boundary checks', () => {
    it('chấp nhận các giá trị đúng biên hợp lệ', () => {
      expect(() =>
        validateVitalSigns({
          temperatureC: 34,
          heartRate: 30,
          heightCm: 30,
          weightKg: 1,
          bloodPressure: '120/80',
          respiratoryRate: 5,
          spo2: 50,
        }),
      ).not.toThrow();

      expect(() =>
        validateVitalSigns({
          temperatureC: 43,
          heartRate: 220,
          heightCm: 250,
          weightKg: 300,
          systolicBp: 300,
          diastolicBp: 200,
          respiratoryRate: 80,
          spo2: 100,
        }),
      ).not.toThrow();
    });

    it.each([
      ['nhiệt độ < 34', { temperatureC: 33.9 }],
      ['nhiệt độ > 43', { temperatureC: 43.1 }],
      ['nhịp tim < 30', { heartRate: 29 }],
      ['nhịp tim > 220', { heartRate: 221 }],
      ['nhịp tim không nguyên', { heartRate: 72.5 }],
      ['chiều cao < 30', { heightCm: 29.9 }],
      ['chiều cao > 250', { heightCm: 250.1 }],
      ['cân nặng < 1', { weightKg: 0.9 }],
      ['cân nặng > 300', { weightKg: 300.1 }],
      ['huyết áp sai định dạng', { bloodPressure: '120-80' }],
      ['huyết áp tâm thu <= tâm trương', { systolicBp: 80, diastolicBp: 90 }],
      ['SpO2 > 100', { spo2: 101 }],
    ])('ném 400 VALIDATION_ERROR khi %s', (_label, input) => {
      expect(() => validateVitalSigns(input)).toThrow();
      try {
        validateVitalSigns(input);
      } catch (err) {
        expect(err).toMatchObject({
          httpStatus: HttpStatus.BAD_REQUEST,
          code: ErrorCodes.VALIDATION_ERROR,
        });
      }
    });
  });
});
