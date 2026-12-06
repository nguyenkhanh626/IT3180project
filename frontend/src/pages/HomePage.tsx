import { ReloadOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Row,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import type { DescriptionsProps } from 'antd';
import { useHealthQuery } from '@/shared/api/health.api';
import { formatDateTime } from '@/shared/utils/format';

const { Paragraph, Text, Title } = Typography;

const UPCOMING_MODULES = [
  {
    title: 'Tiếp đón & đăng ký khám',
    description: 'Tiếp nhận bệnh nhân, cấp số thứ tự, đăng ký khám.',
  },
  {
    title: 'Khám bệnh & chỉ định',
    description: 'Ghi nhận chẩn đoán, chỉ định cận lâm sàng, kê đơn.',
  },
  {
    title: 'Viện phí & thanh toán',
    description: 'Lập hoá đơn, thu tiền, theo dõi công nợ.',
  },
  {
    title: 'Danh mục & báo cáo',
    description: 'Quản lý danh mục thuốc, dịch vụ và báo cáo thống kê.',
  },
];

export default function HomePage() {
  const { data, error, isError, isFetching, isLoading, refetch } = useHealthQuery();

  const healthItems: DescriptionsProps['items'] = [
    {
      key: 'status',
      label: 'Trạng thái API',
      children: data ? (
        <Tag color={data.status === 'ok' ? 'green' : 'orange'}>
          {data.status === 'ok' ? 'Hoạt động' : 'Suy giảm'}
        </Tag>
      ) : (
        '-'
      ),
    },
    {
      key: 'database',
      label: 'Cơ sở dữ liệu',
      children: data ? (
        <Tag color={data.database === 'up' ? 'green' : 'red'}>
          {data.database === 'up' ? 'Kết nối' : 'Mất kết nối'}
        </Tag>
      ) : (
        '-'
      ),
    },
    { key: 'timezone', label: 'Múi giờ', children: data?.timezone ?? '-' },
    { key: 'uptime', label: 'Uptime', children: data ? `${data.uptime} giây` : '-' },
    {
      key: 'timestamp',
      label: 'Thời điểm kiểm tra',
      children: data ? formatDateTime(data.timestamp) : '-',
    },
  ];

  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Card
        title="Trạng thái hệ thống"
        extra={
          <Button icon={<ReloadOutlined />} loading={isFetching} onClick={() => void refetch()}>
            Kiểm tra lại
          </Button>
        }
      >
        {isError ? (
          <Alert
            type="error"
            showIcon
            message="Không lấy được trạng thái hệ thống"
            description={error?.message ?? 'Vui lòng kiểm tra backend đã chạy chưa.'}
            style={{ marginBottom: 16 }}
          />
        ) : null}
        {isLoading ? (
          <Spin />
        ) : (
          <Descriptions column={{ xs: 1, sm: 1, md: 2 }} items={healthItems} />
        )}
      </Card>

      <Card title="Phân hệ dự kiến">
        <Row gutter={[16, 16]}>
          {UPCOMING_MODULES.map((module) => (
            <Col key={module.title} xs={24} md={12} xl={6}>
              <Card size="small" type="inner" title={module.title}>
                <Text type="secondary">{module.description}</Text>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      <Card>
        <Title level={5} style={{ marginTop: 0 }}>
          Khung dự án TV1-01
        </Title>
        <Paragraph type="secondary" style={{ marginBottom: 0 }}>
          Frontend React 18 + Vite + Ant Design 5 + React Query + React Router đã sẵn sàng kết nối
          backend NestJS 10 qua endpoint <Text code>GET /api/health</Text>.
        </Paragraph>
      </Card>
    </Space>
  );
}
