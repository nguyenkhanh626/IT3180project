export type InvoiceCalculatorItemType = 'consultation' | 'service' | 'medicine';

export interface InvoiceCalculatorItem {
  type: InvoiceCalculatorItemType;
  refId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  insuranceCovered: boolean;
}

export interface PatientInsurance {
  code: string | null;
  rate: number;
  expiry: Date | string | null;
}

export interface CalculatedInvoiceItem extends InvoiceCalculatorItem {
  amount: number;
  insuranceAmount: number;
  patientAmount: number;
}

export interface InvoiceCalculationResult {
  items: CalculatedInvoiceItem[];
  subtotal: number;
  insuranceAmount: number;
  total: number;
  isInsuranceValid: boolean;
  appliedInsuranceRate: number;
}

const VN_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Normalizes a Date or YYYY-MM-DD string to a validated YYYY-MM-DD date-only string
 * in the Asia/Ho_Chi_Minh timezone.
 */
export function toDateOnlyString(input: Date | string): string {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new Error('Invalid Date passed to invoice calculator');
    }
    return VN_DATE_FORMATTER.format(input);
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      throw new Error(`Invalid date string format: "${input}"`);
    }
    const datePart = trimmed.slice(0, 10);
    const [yearStr, monthStr, dayStr] = datePart.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) {
      throw new Error(`Invalid calendar date: "${input}"`);
    }
    return datePart;
  }

  throw new Error('Date input must be a Date or YYYY-MM-DD string');
}

/**
 * Pure BR-14 invoice and BHYT calculation.
 * - amount = quantity * unitPrice
 * - If insurance card is valid (expiry >= today) and item.insuranceCovered === true:
 *   insuranceAmount = Math.round(amount * rate / 100), else 0
 * - total = subtotal - insuranceAmount
 */
export function calculateInvoice(
  items: InvoiceCalculatorItem[],
  insurance: PatientInsurance | null | undefined,
  today: Date | string,
): InvoiceCalculationResult {
  const todayStr = toDateOnlyString(today);

  if (insurance != null) {
    if (!Number.isFinite(insurance.rate) || insurance.rate < 0 || insurance.rate > 100) {
      throw new Error(`Invalid insurance rate: ${insurance.rate}`);
    }
  }

  const hasValidExpiry =
    insurance?.expiry != null && toDateOnlyString(insurance.expiry) >= todayStr;

  const isInsuranceValid = Boolean(
    insurance != null && insurance.code?.trim() && hasValidExpiry && insurance.rate > 0,
  );

  const appliedInsuranceRate = isInsuranceValid && insurance ? insurance.rate : 0;

  const calculatedItems: CalculatedInvoiceItem[] = items.map((item) => {
    if (!Number.isFinite(item.quantity) || item.quantity < 0) {
      throw new Error(`Invalid quantity for item "${item.name}": ${item.quantity}`);
    }
    if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) {
      throw new Error(`Invalid unitPrice for item "${item.name}": ${item.unitPrice}`);
    }

    const amount = item.quantity * item.unitPrice;
    const insuranceAmount =
      isInsuranceValid && item.insuranceCovered
        ? Math.round((amount * appliedInsuranceRate) / 100)
        : 0;
    const patientAmount = amount - insuranceAmount;

    return {
      ...item,
      amount,
      insuranceAmount,
      patientAmount,
    };
  });

  const subtotal = calculatedItems.reduce((sum, item) => sum + item.amount, 0);
  const insuranceAmount = calculatedItems.reduce((sum, item) => sum + item.insuranceAmount, 0);
  const total = subtotal - insuranceAmount;

  return {
    items: calculatedItems,
    subtotal,
    insuranceAmount,
    total,
    isInsuranceValid,
    appliedInsuranceRate,
  };
}
