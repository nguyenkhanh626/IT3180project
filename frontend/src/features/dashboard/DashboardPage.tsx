import { ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Col, DatePicker, Row, Space, Statistic } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import PageHeader from '@/components/PageHeader';
import { ApiError } from '@/shared/api/client';
import { formatCurrency } from '@/shared/utils/format';
import InventoryAlertCards from './InventoryAlertCards';
import RevenueChart from './RevenueChart';
import TopDiseasesTable from './TopDiseasesTable';
import TopMedicinesTable from './TopMedicinesTable';
import { MOCK_TOP_DISEASES, MOCK_TOP_DISEASES_TOTAL_CASES } from './mock-top-diseases';
import {
  useInventoryAlertsQuery,
  useRevenueReportQuery,
  useTopDiseasesQuery,
  useTopMedicinesQuery,
} from './useDashboard';

const { RangePicker } = DatePicker;

type DashboardRange = [Dayjs, Dayjs];

const RANGE_PRESETS: Array<{ label: string; value: DashboardRange }> = [
  { label: 'Tháng này', value: [dayjs().startOf('month'), dayjs()] },
  { label: '7 ngày qua', value: [dayjs().subtract(6, 'day'), dayjs()] },
  { label: '30 ngày qua', value: [dayjs().subtract(29, 'day'), dayjs()] },
  { label: 'Hôm nay', value: [dayjs(), dayjs()] },
];

export default function DashboardPage() {
  const [range, setRange] = useState<DashboardRange>(RANGE_PRESETS[0].value);
  const from = range[0].format('YYYY-MM-DD');
  const to = range[1].format('YYYY-MM-DD');

  const revenueQuery = useRevenueReportQuery({ from, to });
  const topDiseasesQuery = useTopDiseasesQuery({ from, to });
  const topMedicinesQuery = useTopMedicinesQuery({ from, to });
  const alertsQuery = useInventoryAlertsQuery();

  const summary = revenueQuery.data?.summary;
  // API top-diseases có thể chưa sẵn sàng -> hiển thị dữ liệu mẫu kèm nhãn cảnh báo.
  const isTopDiseasesMock = topDiseasesQuery.isError;
  const diseaseItems = isTopDiseasesMock ? MOCK_TOP_DISEASES : (topDiseasesQuery.data?.items ?? []);
  const diseaseTotalCases = isTopDiseasesMock
    ? MOCK_TOP_DISEASES_TOTAL_CASES
    : (topDiseasesQuery.data?.totalCases ?? 0);

  const handleRefresh = () => {
    void revenueQuery.refetch();
    void topDiseasesQuery.refetch();
    void topMedicinesQuery.refetch();
    void alertsQuery.refetch();
  };

  return (
    <div>
      <PageHeader
        title="Tổng quan"
        description="Doanh thu theo ngày, top bệnh và cảnh báo kho trong khoảng ngày đã chọn"
        extra={
          <Space wrap>
            <RangePicker
              allowClear={false}
              format="DD/MM/YYYY"
              presets={RANGE_PRESETS}
              value={range}
              onChange={(values) => {
                const [start, end] = values ?? [];
                if (start && end) {
                  setRange([start, end]);
                }
              }}
            />
            <Button
              icon={<ReloadOutlined />}
              loading={revenueQuery.isFetching}
              onClick={handleRefresh}
            >
              Làm mới
            </Button>
          </Space>
        }
      />

      {revenueQuery.isError ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            revenueQuery.error instanceof ApiError
              ? revenueQuery.error.message
              : 'Không tải được báo cáo doanh thu.'
          }
          action={
            <Button size="small" onClick={() => void revenueQuery.refetch()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {alertsQuery.isError ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            alertsQuery.error instanceof ApiError
              ? alertsQuery.error.message
              : 'Không tải được dữ liệu cảnh báo kho.'
          }
          action={
            <Button size="small" onClick={() => void alertsQuery.refetch()}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {isTopDiseasesMock ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Không tải được báo cáo top bệnh, đang hiển thị dữ liệu mẫu."
        />
      ) : null}

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} xl={6}>
          <Card loading={revenueQuery.isLoading}>
            <Statistic title="Lượt khám đã thanh toán" value={summary?.invoiceCount ?? 0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card loading={revenueQuery.isLoading}>
            <Statistic
              title="Tổng doanh thu"
              value={summary?.subtotal ?? 0}
              formatter={(value) => formatCurrency(Number(value))}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card loading={revenueQuery.isLoading}>
            <Statistic
              title="BHYT chi trả"
              value={summary?.insuranceAmount ?? 0}
              valueStyle={{ color: '#389e0d' }}
              formatter={(value) => formatCurrency(Number(value))}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Card loading={revenueQuery.isLoading}>
            <Statistic
              title="Khách phải trả"
              value={summary?.totalAmount ?? 0}
              valueStyle={{ color: '#cf1322' }}
              formatter={(value) => formatCurrency(Number(value))}
            />
          </Card>
        </Col>
      </Row>

      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <RevenueChart
          daily={revenueQuery.data?.daily ?? []}
          from={revenueQuery.data?.from ?? from}
          to={revenueQuery.data?.to ?? to}
          loading={revenueQuery.isLoading}
        />

        <InventoryAlertCards data={alertsQuery.data} loading={alertsQuery.isLoading} />

        <TopDiseasesTable
          items={diseaseItems}
          totalCases={diseaseTotalCases}
          loading={topDiseasesQuery.isLoading}
          isMock={isTopDiseasesMock}
        />

        <TopMedicinesTable
          items={topMedicinesQuery.data?.items ?? []}
          loading={topMedicinesQuery.isLoading}
        />
      </Space>
    </div>
  );
}
