/**
 * Trang thai hoa don (cot invoices.status).
 */
export enum InvoiceStatus {
  Issued = 'issued',
  Paid = 'paid',
  Cancelled = 'cancelled',
}

/**
 * Loai dong hoa don (cot invoice_details.item_type).
 */
export enum InvoiceItemType {
  Consultation = 'consultation',
  Service = 'service',
  Medicine = 'medicine',
}

/**
 * Phuong thuc thanh toan (cot invoices.payment_method).
 */
export enum PaymentMethod {
  Cash = 'cash',
  Transfer = 'transfer',
}
