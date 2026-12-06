import { CalendarOutlined, MedicineBoxOutlined, RightOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Empty, Result, Space, Spin, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import MoneyText from '@/components/MoneyText';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { ApiError } from '@/shared/api/client';
import { usePatientHistoryQuery } from './usePortal';

export function MyHistoryPage() {
  const { patientId: routePatientId } = useParams<{ patientId?: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const targetPatientId = routePatientId ?? user?.patientId ?? null;
  const { data, isLoading, error } = usePatientHistoryQuery(targetPatientId);

  const apiError = error instanceof ApiError ? error : null;

  if (apiError?.status === 403) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <Result
          status="403"
          title="403 - Không có quyền truy cập"
          subTitle="Bạn không được phép xem lịch sử khám của bệnh nhân khác."
          extra={
            <Button type="primary" onClick={() => navigate('/my-history')}>
              Về lịch sử của tôi
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 880, margin: '0 auto' }}>
      <PageHeader
        title="Lịch sử khám bệnh"
        description="Xem lại chẩn đoán, đơn thuốc và hóa đơn các lượt khám đã hoàn tất"
      />

      {!targetPatientId && (
        <Alert
          type="warning"
          showIcon
          message="Tài khoản chưa liên kết hồ sơ bệnh nhân"
          description={
            <span>
              Vui lòng liên kết hồ sơ bằng CCCD và ngày sinh để xem lịch sử khám.{' '}
              <Link to="/link-patient">Liên kết hồ sơ ngay</Link>
            </span>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      {error && apiError?.status !== 403 && (
        <Alert
          type="error"
          showIcon
          message={apiError?.message ?? 'Không thể tải lịch sử khám bệnh.'}
          style={{ marginBottom: 16 }}
        />
      )}

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: 48 }}>
          <Spin size="large" />
        </div>
      ) : !data || data.length === 0 ? (
        <Card>
          <Empty description="Bạn chưa có lượt khám nào đã hoàn tất" />
        </Card>
      ) : (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          {data.map((item) => {
            const detailParams = new URLSearchParams();
            if (item.invoiceId) detailParams.set('invoiceId', item.invoiceId);
            if (item.prescriptionId) {
              detailParams.set('prescriptionId', item.prescriptionId);
            }

            return (
              <Card key={item.appointmentId} size="small">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <Space size={8} wrap>
                    <Tag icon={<CalendarOutlined />} color="blue">
                      {dayjs(item.appointmentDate, 'YYYY-MM-DD').format('DD/MM/YYYY')}
                    </Tag>
                    <Typography.Text strong>{item.specialtyName}</Typography.Text>
                  </Space>
                  {item.invoiceStatus ? (
                    <StatusTag status={item.invoiceStatus} />
                  ) : (
                    <Tag>Chưa có hóa đơn</Tag>
                  )}
                </div>

                <div style={{ marginBottom: 6 }}>
                  <Typography.Text type="secondary">Bác sĩ: </Typography.Text>
                  <Typography.Text>{item.doctorName}</Typography.Text>
                </div>

                {item.icd10Code && (
                  <div style={{ marginBottom: 6 }}>
                    <MedicineBoxOutlined style={{ marginRight: 6, color: '#1677ff' }} />
                    <Typography.Text strong>
                      {item.icd10Code}
                      {item.icd10Name ? ` - ${item.icd10Name}` : ''}
                    </Typography.Text>
                  </div>
                )}

                {item.conclusion && (
                  <Typography.Paragraph
                    type="secondary"
                    ellipsis={{ rows: 2 }}
                    style={{ marginBottom: 10 }}
                  >
                    {item.conclusion}
                  </Typography.Paragraph>
                )}

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    paddingTop: 8,
                    borderTop: '1px solid #f0f0f0',
                  }}
                >
                  <div>
                    <Typography.Text type="secondary">Chi phí: </Typography.Text>
                    <MoneyText value={item.invoiceTotalAmount} strong />
                  </div>
                  <Button
                    type="primary"
                    size="small"
                    icon={<RightOutlined />}
                    iconPosition="end"
                    disabled={!item.medicalRecordId}
                    onClick={() =>
                      navigate(
                        `/my-history/visits/${item.medicalRecordId}?${detailParams.toString()}`,
                      )
                    }
                  >
                    Xem chi tiết
                  </Button>
                </div>
              </Card>
            );
          })}
        </Space>
      )}
    </div>
  );
}

export default MyHistoryPage;
