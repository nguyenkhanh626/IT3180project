/**
 * Trang thai benh an (cot medical_records.status).
 */
export enum MedicalRecordStatus {
  InProgress = 'in_progress',
  Finalized = 'finalized',
}

/**
 * Trang thai chi dinh can lam sang (cot service_orders.status).
 */
export enum ServiceOrderStatus {
  Ordered = 'ordered',
  Completed = 'completed',
  Cancelled = 'cancelled',
}
