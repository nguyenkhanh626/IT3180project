import { Card, Empty, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { TopMedicineItem } from '@/shared/types/models';
import { formatCurrency } from '@/shared/utils/format';

interface TopMedicinesTableProps {
  items: TopMedicineItem[];
  loading: boolean;
}

const columns: ColumnsType<TopMedicineItem> = [
  {
    title: 'Hạng',
    key: 'rank',
    width: 65,
    render: (_value, _record, index) => index + 1,
  },
  {
    title: 'Mã thuốc',
    dataIndex: 'medicineCode',
    key: 'medicineCode',
    width: 120,
    render: (code: string) => <Typography.Text code>{code}</Typography.Text>,
  },
  {
    title: 'Tên thuốc',
    dataIndex: 'medicineName',
    key: 'medicineName',
  },
  {
    title: 'Đơn vị',
    dataIndex: 'unit',
    key: 'unit',
    width: 90,
  },
  {
    title: 'Số lượng phát',
    dataIndex: 'totalQuantity',
    key: 'totalQuantity',
    align: 'right',
    width: 130,
    render: (qty: number) => <strong>{qty.toLocaleString('vi-VN')}</strong>,
  },
  {
    title: 'Doanh thu',
    dataIndex: 'totalRevenue',
    key: 'totalRevenue',
    align: 'right',
    width: 160,
    render: (revenue: number) => <strong>{formatCurrency(revenue)}</strong>,
  },
];

export default function TopMedicinesTable({ items, loading }: TopMedicinesTableProps) {
  const totalQty = items.reduce((sum, item) => sum + item.totalQuantity, 0);

  return (
    <Card
      title="Top 10 thuốc đã cấp phát"
      loading={loading}
      extra={
        <Typography.Text type="secondary">
          Tổng {totalQty.toLocaleString('vi-VN')} đơn vị đã phát
        </Typography.Text>
      }
    >
      <Table<TopMedicineItem>
        rowKey="medicineId"
        size="small"
        pagination={false}
        columns={columns}
        dataSource={items}
        locale={{
          emptyText: <Empty description="Chưa có thuốc nào được cấp phát trong khoảng ngày" />,
        }}
      />
    </Card>
  );
}
