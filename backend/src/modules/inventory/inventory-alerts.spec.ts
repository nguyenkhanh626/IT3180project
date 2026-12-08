import { classifyBatchExpiry, NEAR_EXPIRY_THRESHOLD_DAYS } from './inventory-alerts';

describe('classifyBatchExpiry (TV5-08 / BR-12 boundaries)', () => {
  const TODAY = '2026-12-08';

  it('classifies yesterday (-1 day) as expired', () => {
    const res = classifyBatchExpiry('2026-12-07', TODAY);
    expect(res).toEqual({ status: 'expired', daysRemaining: -1 });
  });

  it('classifies expiring today (0 days) as near_expiry, not expired', () => {
    const res = classifyBatchExpiry(TODAY, TODAY);
    expect(res).toEqual({ status: 'near_expiry', daysRemaining: 0 });
  });

  it('classifies 89 days remaining as near_expiry (< 90 days)', () => {
    // 2026-12-08 + 89 ngay = 2027-03-07
    const res = classifyBatchExpiry('2027-03-07', TODAY);
    expect(NEAR_EXPIRY_THRESHOLD_DAYS).toBe(90);
    expect(res).toEqual({ status: 'near_expiry', daysRemaining: 89 });
  });

  it('classifies 90 days remaining as ok (not under 90 days)', () => {
    // 2026-12-08 + 90 ngay = 2027-03-08
    const res = classifyBatchExpiry('2027-03-08', TODAY);
    expect(res).toEqual({ status: 'ok', daysRemaining: 90 });
  });

  it('classifies 91 days remaining as ok', () => {
    // 2026-12-08 + 91 ngay = 2027-03-09
    const res = classifyBatchExpiry('2027-03-09', TODAY);
    expect(res).toEqual({ status: 'ok', daysRemaining: 91 });
  });
});
