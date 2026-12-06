import { ValueTransformer } from 'typeorm';

/**
 * Transformer cho cot tien NUMERIC(12,0): PostgreSQL tra ve string, chuyen sang number.
 *
 * Vi du:
 *   @Column('numeric', { precision: 12, scale: 0, transformer: numericTransformer })
 *   price!: number;
 */
export const numericTransformer: ValueTransformer = {
  to(value?: number | null): number | null {
    if (value === undefined || value === null) {
      return null;
    }
    return value;
  },
  from(value?: string | number | null): number | null {
    if (value === undefined || value === null) {
      return null;
    }
    return typeof value === 'number' ? value : Number(value);
  },
};
