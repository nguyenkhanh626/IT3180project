import { calculateInvoice, InvoiceCalculatorItem, PatientInsurance } from './invoice-calculator';

describe('calculateInvoice (BR-14 decision table)', () => {
  const TODAY = '2026-11-30';
  const YESTERDAY = '2026-11-29';
  const TOMORROW = '2026-12-01';

  const makeItem = (overrides: Partial<InvoiceCalculatorItem> = {}): InvoiceCalculatorItem => ({
    type: 'consultation',
    refId: 'srv-1',
    name: 'Khám chuyên khoa Nội',
    quantity: 1,
    unitPrice: 150000,
    insuranceCovered: true,
    ...overrides,
  });

  describe('Decision table: card status x rate x insuranceCovered', () => {
    type CardState = 'valid' | 'expiring_today' | 'expired' | 'no_card';
    const cardStates: Array<{
      label: CardState;
      buildInsurance: (rate: number) => PatientInsurance | null;
      expectActive: boolean;
    }> = [
      {
        label: 'valid',
        buildInsurance: (rate) => ({
          code: 'DN4010123456789',
          rate,
          expiry: TOMORROW,
        }),
        expectActive: true,
      },
      {
        label: 'expiring_today',
        buildInsurance: (rate) => ({
          code: 'DN4010123456789',
          rate,
          expiry: TODAY,
        }),
        expectActive: true,
      },
      {
        label: 'expired',
        buildInsurance: (rate) => ({
          code: 'DN4010123456789',
          rate,
          expiry: YESTERDAY,
        }),
        expectActive: false,
      },
      {
        label: 'no_card',
        buildInsurance: () => null,
        expectActive: false,
      },
    ];

    const rates = [0, 80, 95, 100];
    const coveredOptions = [true, false];

    const cases = cardStates.flatMap((card) =>
      rates.flatMap((rate) =>
        coveredOptions.map((covered) => {
          const amount = 200000;
          const expectedIns =
            card.expectActive && covered && rate > 0 ? Math.round((amount * rate) / 100) : 0;
          return {
            cardLabel: card.label,
            insurance: card.buildInsurance(rate),
            rate,
            covered,
            expectActive: card.expectActive && rate > 0,
            expectedInsuranceAmount: expectedIns,
            expectedTotal: amount - expectedIns,
          };
        }),
      ),
    );

    it.each(cases)(
      'card=$cardLabel | rate=$rate% | covered=$covered -> insuranceAmount=$expectedInsuranceAmount, total=$expectedTotal',
      ({ insurance, rate, covered, expectActive, expectedInsuranceAmount, expectedTotal }) => {
        const item = makeItem({
          quantity: 2,
          unitPrice: 100000,
          insuranceCovered: covered,
        });

        const result = calculateInvoice([item], insurance, TODAY);

        expect(result.subtotal).toBe(200000);
        expect(result.insuranceAmount).toBe(expectedInsuranceAmount);
        expect(result.total).toBe(expectedTotal);
        expect(result.isInsuranceValid).toBe(expectActive);
        expect(result.appliedInsuranceRate).toBe(expectActive ? rate : 0);
        expect(result.items[0]).toMatchObject({
          amount: 200000,
          insuranceAmount: expectedInsuranceAmount,
          patientAmount: expectedTotal,
        });
      },
    );
  });

  describe('No-card / incomplete card variations', () => {
    const item = makeItem({ quantity: 1, unitPrice: 100000, insuranceCovered: true });

    it('treats undefined insurance as no card', () => {
      const result = calculateInvoice([item], undefined, TODAY);
      expect(result.isInsuranceValid).toBe(false);
      expect(result.insuranceAmount).toBe(0);
      expect(result.total).toBe(100000);
    });

    it('treats blank insurance code as no card', () => {
      const result = calculateInvoice([item], { code: '   ', rate: 80, expiry: TOMORROW }, TODAY);
      expect(result.isInsuranceValid).toBe(false);
      expect(result.insuranceAmount).toBe(0);
    });

    it('treats null insurance expiry as invalid/no card', () => {
      const result = calculateInvoice(
        [item],
        { code: 'DN4010123456789', rate: 80, expiry: null },
        TODAY,
      );
      expect(result.isInsuranceValid).toBe(false);
      expect(result.insuranceAmount).toBe(0);
    });
  });

  describe('Multi-item mixed invoice and per-line rounding', () => {
    it('calculates consultation + uncovered lab + mixed medicines with 80% valid BHYT', () => {
      const items: InvoiceCalculatorItem[] = [
        {
          type: 'consultation',
          refId: 'srv-consult',
          name: 'Khám Nội tổng quát',
          quantity: 1,
          unitPrice: 150000,
          insuranceCovered: true,
        },
        {
          type: 'service',
          refId: 'srv-lab',
          name: 'Xét nghiệm theo yêu cầu',
          quantity: 1,
          unitPrice: 200000,
          insuranceCovered: false,
        },
        {
          type: 'medicine',
          refId: 'med-1',
          name: 'Paracetamol 500mg',
          quantity: 10,
          unitPrice: 2000,
          insuranceCovered: true,
        },
        {
          type: 'medicine',
          refId: 'med-2',
          name: 'Vitamin C bổ sung',
          quantity: 10,
          unitPrice: 5000,
          insuranceCovered: false,
        },
      ];

      const result = calculateInvoice(
        items,
        { code: 'HC4010123456789', rate: 80, expiry: '2027-01-01' },
        TODAY,
      );

      expect(result.subtotal).toBe(420000);
      expect(result.insuranceAmount).toBe(136000);
      expect(result.total).toBe(284000);
      expect(result.items.map((i) => i.patientAmount)).toEqual([30000, 200000, 4000, 50000]);
    });

    it('rounds insuranceAmount per line using Math.round before summing', () => {
      const items: InvoiceCalculatorItem[] = [
        makeItem({ refId: 'm1', quantity: 1, unitPrice: 333, insuranceCovered: true }),
        makeItem({ refId: 'm2', quantity: 1, unitPrice: 333, insuranceCovered: true }),
      ];

      const result = calculateInvoice(
        items,
        { code: 'DN4010000000001', rate: 80, expiry: TODAY },
        TODAY,
      );

      expect(result.items[0].insuranceAmount).toBe(266);
      expect(result.items[1].insuranceAmount).toBe(266);
      expect(result.insuranceAmount).toBe(532);
      expect(result.total).toBe(666 - 532);
    });

    it('rounds 0.5 up per Math.round and handles 95% rate', () => {
      const items: InvoiceCalculatorItem[] = [
        makeItem({ refId: 'm1', quantity: 1, unitPrice: 15, insuranceCovered: true }),
        makeItem({ refId: 'm2', quantity: 1, unitPrice: 10, insuranceCovered: true }),
      ];

      const result = calculateInvoice(
        items,
        { code: 'CN4010000000001', rate: 95, expiry: TODAY },
        TODAY,
      );

      expect(result.items[0].insuranceAmount).toBe(14);
      expect(result.items[1].insuranceAmount).toBe(10);
      expect(result.insuranceAmount).toBe(24);
      expect(result.total).toBe(1);
    });
  });

  describe('Date objects, timezone boundaries, and input validation', () => {
    it('accepts Date objects and formats in Asia/Ho_Chi_Minh timezone', () => {
      const vnDec1 = new Date('2026-11-30T18:00:00.000Z');
      const item = makeItem({ quantity: 1, unitPrice: 100000, insuranceCovered: true });

      const expiredResult = calculateInvoice(
        [item],
        { code: 'DN4010123456789', rate: 80, expiry: '2026-11-30' },
        vnDec1,
      );
      expect(expiredResult.isInsuranceValid).toBe(false);
      expect(expiredResult.insuranceAmount).toBe(0);

      const validResult = calculateInvoice(
        [item],
        { code: 'DN4010123456789', rate: 80, expiry: '2026-12-01' },
        vnDec1,
      );
      expect(validResult.isInsuranceValid).toBe(true);
      expect(validResult.insuranceAmount).toBe(80000);
    });

    it('handles empty items list', () => {
      const result = calculateInvoice(
        [],
        { code: 'DN4010123456789', rate: 80, expiry: TOMORROW },
        TODAY,
      );
      expect(result.subtotal).toBe(0);
      expect(result.insuranceAmount).toBe(0);
      expect(result.total).toBe(0);
      expect(result.items).toEqual([]);
    });

    it('throws on invalid calendar dates or negative numbers', () => {
      const item = makeItem();
      expect(() => calculateInvoice([item], null, '2026-02-30')).toThrow();
      expect(() => calculateInvoice([makeItem({ quantity: -1 })], null, TODAY)).toThrow();
      expect(() => calculateInvoice([makeItem({ unitPrice: -500 })], null, TODAY)).toThrow();
      expect(() =>
        calculateInvoice([item], { code: 'DN401', rate: -10, expiry: TOMORROW }, TODAY),
      ).toThrow();
    });
  });
});
