/**
 * Enum dung chung o backend.
 * Khi them enum moi, dong bo sang frontend/src/shared/types/enums.ts.
 *
 * Quy uoc: moi nhom nghiep vu mot file *.enum.ts, barrel nay re-export tat ca
 * de code nghiep vu chi can import tu '../../common/enums'.
 * Migration doc truc tiep enum de build CHECK constraint (mot nguon su that duy nhat).
 */
export * from './appointment.enum';
export * from './audit.enum';
export * from './blood-type.enum';
export * from './catalog.enum';
export * from './gender.enum';
export * from './insurance.enum';
export * from './inventory.enum';
export * from './invoice.enum';
export * from './medical-record.enum';
export * from './prescription.enum';
export * from './role.enum';

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export enum SortOrder {
  Asc = 'ASC',
  Desc = 'DESC',
}
