import type { ReactNode } from 'react';

/**
 * Khung in dùng chung cho phiếu khám / hoá đơn / đơn thuốc.
 * Khi in, trình duyệt chỉ giữ lại vùng nội dung này (class print-layout).
 */
export default function PrintLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="print-layout"
      style={{ background: '#fff', padding: 24, maxWidth: 900, margin: '0 auto' }}
    >
      {children}
    </div>
  );
}
