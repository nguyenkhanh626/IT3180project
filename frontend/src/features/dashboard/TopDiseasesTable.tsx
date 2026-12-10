import { Card, Empty, Progress, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { TopDiseaseItem } from '@/shared/types/models';

interface TopDiseasesTableProps {
  items: TopDiseaseItem[];
  totalCases: number;
  loading: boolean;
  isMock: boolean;
}

const columns: ColumnsType<TopDiseaseItem> = [
  {
    title: 'Hạng',
    key: 'rank',
    width: 65,
    render: (_value, _record, index) => index + 1,
  },
  {
    title: 'Mã ICD-10',
    dataIndex: 'icd10Code',
    key: 'icd10Code',
    width: 110,
    render: (code: string) => <Typography.Text code>{code}</Typography.Text>,
  },
  {
    title: 'Tên bệnh',
    dataIndex: 'icd10Name',
    key: 'icd10Name',
  },
  {
    title: 'Số lượt',
    dataIndex: 'count',
    key: 'count',
    align: 'right',
    width: 90,
    render: (count: number) => <strong>{count}</strong>,
  },
  {
    title: 'Tỷ lệ',
    dataIndex: 'percentage',
    key: 'percentage',
    width: 170,
    render: (percentage: number) => (
      <Progress percent={percentage} size="small" strokeColor="#1677ff" />
    ),
  },
];

export default function TopDiseasesTable({
  items,
  totalCases,
  loading,
  isMock,
}: TopDiseasesTableProps) {
  return (
    <Card
      title="Top 10 bệnh theo ICD-10"
      loading={loading}
      extra={
        isMock ? (
          <Tag color="orange">Dữ liệu mẫu</Tag>
        ) : (
          <Typography.Text type="secondary">{totalCases} lượt đã chốt</Typography.Text>
        )
      }
    >
      <Table<TopDiseaseItem>
        rowKey="icd10Code"
        size="small"
        pagination={false}
        columns={columns}
        dataSource={items}
        locale={{
          emptyText: <Empty description="Chưa có bệnh án nào được chốt trong khoảng ngày" />,
        }}
      />
    </Card>
  );
}
