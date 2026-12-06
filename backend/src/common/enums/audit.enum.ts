/**
 * Ma thao tac ghi audit log (cot audit_logs.action).
 */
export enum AuditAction {
  CreateRecord = 'CREATE_RECORD',
  UpdateRecord = 'UPDATE_RECORD',
  FinalizeRecord = 'FINALIZE_RECORD',
  PayInvoice = 'PAY_INVOICE',
  CancelInvoice = 'CANCEL_INVOICE',
  DispensePrescription = 'DISPENSE_PRESCRIPTION',
  ImportInventory = 'IMPORT_INVENTORY',
  ToggleUser = 'TOGGLE_USER',
}
