import { CheckCircleOutlined, ClockCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { Card, Col, Divider, Empty, Row, Space, Statistic, Tag, Typography } from 'antd';
import type { InventoryAlertsResponse } from '@/shared/types/models';
import { formatDate } from '@/shared/utils/format';

interface InventoryAlertCardsProps {
  data?: InventoryAlertsResponse;
  loading: boolean;
}

/** Danh sách rút gọn 3 cảnh báo đầu tiên để hiển thị trên dashboard. */
const PREVIEW_SIZE = 3;

export default function InventoryAlertCards({ data, loading }: InventoryAlertCardsProps) {
  const expired = data?.expired ?? [];
  const nearExpiry = data?.nearExpiry ?? [];
  const lowStock = data?.lowStock ?? [];

  const expiredQuantity = expired.reduce((sum, batch) => sum + batch.quantityRemaining, 0);

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={8}>
        <Card
          loading={loading}
          title={
            <Space size={8}>
              <WarningOutlined style={{ color: '#cf1322' }} />
              <span>Lô đã hết hạn</span>
            </Space>
          }
          extra={<Tag color="red">{data?.summary.expiredCount ?? 0} lô</Tag>}
        >
          <Statistic
            title="Số lượng còn tồn của lô hết hạn"
            value={expiredQuantity}
            valueStyle={{ color: '#cf1322' }}
          />
          <Divider style={{ margin: '12px 0' }} />
          {expired.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có lô hết hạn" />
          ) : (
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {expired.slice(0, PREVIEW_SIZE).map((batch) => (
                <div key={batch.batchId}>
                  <Typography.Text strong>{batch.medicineName}</Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {' '}
                    · Lô {batch.batchNo} · HSD {formatDate(batch.expiryDate)}
                  </Typography.Text>
                </div>
              ))}
              {expired.length > PREVIEW_SIZE ? (
                <Typography.Text type="secondary">
                  +{expired.length - PREVIEW_SIZE} lô khác
                </Typography.Text>
              ) : null}
            </Space>
          )}
        </Card>
      </Col>

      <Col xs={24} lg={8}>
        <Card
          loading={loading}
          title={
            <Space size={8}>
              <ClockCircleOutlined style={{ color: '#d46b08' }} />
              <span>Lô cận date (&lt; 90 ngày)</span>
            </Space>
          }
          extra={<Tag color="orange">{data?.summary.nearExpiryCount ?? 0} lô</Tag>}
        >
          <Statistic
            title="Lô sắp hết hạn cần ưu tiên xuất"
            value={nearExpiry.length}
            valueStyle={{ color: '#d46b08' }}
          />
          <Divider style={{ margin: '12px 0' }} />
          {nearExpiry.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có lô cận date" />
          ) : (
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {nearExpiry.slice(0, PREVIEW_SIZE).map((batch) => (
                <div key={batch.batchId}>
                  <Typography.Text strong>{batch.medicineName}</Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {' '}
                    · Lô {batch.batchNo} · còn {batch.daysRemaining} ngày
                  </Typography.Text>
                </div>
              ))}
              {nearExpiry.length > PREVIEW_SIZE ? (
                <Typography.Text type="secondary">
                  +{nearExpiry.length - PREVIEW_SIZE} lô khác
                </Typography.Text>
              ) : null}
            </Space>
          )}
        </Card>
      </Col>

      <Col xs={24} lg={8}>
        <Card
          loading={loading}
          title={
            <Space size={8}>
              <CheckCircleOutlined style={{ color: '#0958d9' }} />
              <span>Thuốc dưới tồn tối thiểu</span>
            </Space>
          }
          extra={<Tag color="blue">{data?.summary.lowStockCount ?? 0} thuốc</Tag>}
        >
          <Statistic
            title="Thuốc cần nhập bổ sung"
            value={lowStock.length}
            valueStyle={{ color: '#0958d9' }}
          />
          <Divider style={{ margin: '12px 0' }} />
          {lowStock.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có thuốc thiếu tồn" />
          ) : (
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {lowStock.slice(0, PREVIEW_SIZE).map((medicine) => (
                <div key={medicine.medicineId}>
                  <Typography.Text strong>{medicine.medicineName}</Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {' '}
                    · tồn {medicine.availableStock}/{medicine.minStock} {medicine.unit} · thiếu{' '}
                    {medicine.deficit} {medicine.unit}
                  </Typography.Text>
                </div>
              ))}
              {lowStock.length > PREVIEW_SIZE ? (
                <Typography.Text type="secondary">
                  +{lowStock.length - PREVIEW_SIZE} thuốc khác
                </Typography.Text>
              ) : null}
            </Space>
          )}
        </Card>
      </Col>
    </Row>
  );
}
