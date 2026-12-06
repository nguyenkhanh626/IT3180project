import { formatCurrency } from '@/shared/utils/format';

interface MoneyTextProps {
  value?: number | null;
  strong?: boolean;
}

/** Hiển thị số tiền theo định dạng VND thống nhất. */
export default function MoneyText({ value, strong }: MoneyTextProps) {
  return <span style={strong ? { fontWeight: 600 } : undefined}>{formatCurrency(value)}</span>;
}
