import { HttpStatus } from '@nestjs/common';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { allocateFefo, FefoBatchInput } from './fefo-allocator';

describe('allocateFefo (TV5-04 / BR-11)', () => {
  const TODAY = '2026-12-08';
  const YESTERDAY = '2026-12-07';
  const NEXT_MONTH = '2027-01-10';
  const LATER = '2027-03-20';

  const makeBatch = (overrides: Partial<FefoBatchInput> = {}): FefoBatchInput => ({
    id: 'batch-1',
    expiryDate: NEXT_MONTH,
    quantityRemaining: 50,
    importedAt: '2026-11-01T08:00:00.000Z',
    ...overrides,
  });

  it('allocates from a single batch when stock is sufficient', () => {
    const batches: FefoBatchInput[] = [
      makeBatch({ id: 'batch-later', expiryDate: LATER, quantityRemaining: 100 }),
      makeBatch({ id: 'batch-earlier', expiryDate: NEXT_MONTH, quantityRemaining: 30 }),
    ];

    const result = allocateFefo(batches, 20, TODAY);

    expect(result).toEqual([{ batchId: 'batch-earlier', qty: 20 }]);
  });

  it('splits allocation across two batches ordered by earliest expiryDate', () => {
    const batches: FefoBatchInput[] = [
      makeBatch({ id: 'batch-2', expiryDate: LATER, quantityRemaining: 25 }),
      makeBatch({ id: 'batch-1', expiryDate: NEXT_MONTH, quantityRemaining: 15 }),
    ];

    const result = allocateFefo(batches, 30, TODAY);

    expect(result).toEqual([
      { batchId: 'batch-1', qty: 15 },
      { batchId: 'batch-2', qty: 15 },
    ]);
  });

  it('breaks ties on identical expiryDate by earliest importedAt', () => {
    const batches: FefoBatchInput[] = [
      makeBatch({
        id: 'batch-newer-import',
        expiryDate: NEXT_MONTH,
        quantityRemaining: 20,
        importedAt: '2026-11-15T10:00:00.000Z',
      }),
      makeBatch({
        id: 'batch-older-import',
        expiryDate: NEXT_MONTH,
        quantityRemaining: 10,
        importedAt: '2026-11-05T10:00:00.000Z',
      }),
    ];

    const result = allocateFefo(batches, 18, TODAY);

    expect(result).toEqual([
      { batchId: 'batch-older-import', qty: 10 },
      { batchId: 'batch-newer-import', qty: 8 },
    ]);
  });

  it('skips expired batches (expiryDate < today) and empty batches', () => {
    const batches: FefoBatchInput[] = [
      makeBatch({ id: 'batch-expired', expiryDate: YESTERDAY, quantityRemaining: 100 }),
      makeBatch({ id: 'batch-empty', expiryDate: NEXT_MONTH, quantityRemaining: 0 }),
      makeBatch({ id: 'batch-valid', expiryDate: LATER, quantityRemaining: 12 }),
    ];

    const result = allocateFefo(batches, 10, TODAY);

    expect(result).toEqual([{ batchId: 'batch-valid', qty: 10 }]);
  });

  it('allows batches expiring exactly today (expiryDate === today)', () => {
    const batches: FefoBatchInput[] = [
      makeBatch({ id: 'batch-today', expiryDate: TODAY, quantityRemaining: 5 }),
      makeBatch({ id: 'batch-later', expiryDate: NEXT_MONTH, quantityRemaining: 20 }),
    ];

    const result = allocateFefo(batches, 8, TODAY);

    expect(result).toEqual([
      { batchId: 'batch-today', qty: 5 },
      { batchId: 'batch-later', qty: 3 },
    ]);
  });

  it('allocates all eligible batches when requestedQty equals total available stock', () => {
    const batches: FefoBatchInput[] = [
      makeBatch({ id: 'batch-expired', expiryDate: YESTERDAY, quantityRemaining: 50 }),
      makeBatch({ id: 'batch-1', expiryDate: TODAY, quantityRemaining: 10 }),
      makeBatch({ id: 'batch-2', expiryDate: NEXT_MONTH, quantityRemaining: 15 }),
    ];

    const result = allocateFefo(batches, 25, TODAY);

    expect(result).toEqual([
      { batchId: 'batch-1', qty: 10 },
      { batchId: 'batch-2', qty: 15 },
    ]);
  });

  it('throws INSUFFICIENT_STOCK with missing quantity when eligible stock is not enough', () => {
    const batches: FefoBatchInput[] = [
      makeBatch({ id: 'batch-expired', expiryDate: YESTERDAY, quantityRemaining: 50 }),
      makeBatch({ id: 'batch-1', expiryDate: NEXT_MONTH, quantityRemaining: 7 }),
      makeBatch({ id: 'batch-2', expiryDate: LATER, quantityRemaining: 5 }),
    ];

    expect(() => allocateFefo(batches, 20, TODAY)).toThrow(AppError);

    try {
      allocateFefo(batches, 20, TODAY);
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.code).toBe(ErrorCodes.INSUFFICIENT_STOCK);
      expect(appError.httpStatus).toBe(HttpStatus.CONFLICT);
      expect(appError.message).toContain('8');
    }
  });

  it('throws INSUFFICIENT_STOCK when batches list is empty', () => {
    expect(() => allocateFefo([], 5, TODAY)).toThrow(AppError);

    try {
      allocateFefo([], 5, TODAY);
    } catch (error) {
      const appError = error as AppError;
      expect(appError.code).toBe(ErrorCodes.INSUFFICIENT_STOCK);
      expect(appError.message).toContain('5');
    }
  });

  it('preserves input array and respects Asia/Ho_Chi_Minh timezone', () => {
    // 2026-12-07T18:00:00.000Z la 2026-12-08 01:00:00 theo gio Viet Nam (UTC+7)
    const vnDec8 = new Date('2026-12-07T18:00:00.000Z');
    const batches: FefoBatchInput[] = [
      makeBatch({ id: 'b2', expiryDate: LATER, quantityRemaining: 10 }),
      makeBatch({ id: 'b1', expiryDate: '2026-12-07', quantityRemaining: 10 }),
      makeBatch({ id: 'b3', expiryDate: '2026-12-08', quantityRemaining: 4 }),
    ];
    const originalOrder = batches.map((b) => b.id);

    const result = allocateFefo(batches, 6, vnDec8);

    expect(result).toEqual([
      { batchId: 'b3', qty: 4 },
      { batchId: 'b2', qty: 2 },
    ]);
    expect(batches.map((b) => b.id)).toEqual(originalOrder);
  });

  it('rejects non-positive or non-integer requestedQty', () => {
    const batches = [makeBatch({ quantityRemaining: 10 })];

    expect(() => allocateFefo(batches, 0, TODAY)).toThrow(AppError);
    expect(() => allocateFefo(batches, -3, TODAY)).toThrow(AppError);
    expect(() => allocateFefo(batches, 1.5, TODAY)).toThrow(AppError);
  });
});
