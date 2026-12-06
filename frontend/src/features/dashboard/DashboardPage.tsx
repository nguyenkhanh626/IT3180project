import { Card, Col, Row, Statistic } from 'antd';
import PageHeader from '@/components/PageHeader';

export default function DashboardPage() {
  return (
    <div>
      <PageHeader
        title="Tổng quan"
        description="Số liệu hoạt động trong ngày (TV1-11 sẽ hoàn thiện)"
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card>
            <Statistic title="Lượt khám hôm nay" value={0} />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Statistic title="Doanh thu hôm nay" value={0} suffix="₫" />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Statistic title="Đơn thuốc chờ phát" value={0} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
