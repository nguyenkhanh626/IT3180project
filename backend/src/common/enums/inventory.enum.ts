/**
 * Loai giao dich kho (cot inventory_transactions.type).
 */
export enum InventoryTransactionType {
  Import = 'import',
  Dispense = 'dispense',
  Adjust = 'adjust',
}

/**
 * Loai chung tu tham chieu cua giao dich kho (cot inventory_transactions.reference_type).
 */
export enum InventoryReferenceType {
  Prescription = 'prescription',
  ServiceOrder = 'service_order',
  Invoice = 'invoice',
  Manual = 'manual',
}
