import { ArrowLeftOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Result,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MoneyText from '@/components/MoneyText';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { ApiError } from '@/shared/api/client';
import type { InvoiceDetailItem, PrescriptionDetailItem } from '@/shared/types/models';
import {
  useInvoiceDetailForPortalQuery,
  useMedicalRecordDetailQuery,
  usePrescriptionDetailQuery,
} from './usePortal';

export function VisitDetailPage() {
  const { medicalRecordId } = useParams<{ medicalRecordId: string }>();
  const [searchParams] = useSearchParams();
  const invoiceId = searchParams.get('invoiceId');
  const prescriptionId = searchParams.get('prescriptionId');
  const navigate = useNavigate();

  const recordQuery = useMedicalRecordDetailQuery(medicalRecordId);
  const invoiceQuery = useInvoiceDetailForPortalQuery(invoiceId);
  const prescriptionQuery = usePrescriptionDetailQuery(
    recordQuery.data?.prescription ? null : prescriptionId,
  );

  const recordErr = recordQuery.error instanceof ApiError ? recordQuery.error : null;
  const invoiceErr = invoiceQuery.error instanceof ApiError ? invoiceQuery.error : null;

  if (recordErr?.status === 403 || invoiceErr?.status === 403) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <Result
          status="403"
          title="403 - Không có quyền truy cập"
          subTitle="Bạn không được phép xem bệnh án hoặc hóa đơn của bệnh nhân khác."
          extra={
            <Button type="primary" onClick={() => navigate('/my-history')}>
              Quay lại lịch sử khám
            </Button>
          }
        />
      </div>
    );
  }

  const prescription = recordQuery.data?.prescription ?? prescriptionQuery.data ?? null;
  const prescriptionItems: PrescriptionDetailItem[] =
    prescription?.items ?? prescription?.details ?? [];

  const prescriptionColumns: ColumnsType<PrescriptionDetailItem> = [
    { title: 'Thuốc', dataIndex: 'medicineName', key: 'medicineName' },
    {
      title: 'SL',
      key: 'qty',
      width: 90,
      render: (_, r) => `${r.quantity} ${r.unit ?? ''}`,
    },
    {
      title: 'Cách dùng',
      key: 'usage',
      render: (_, r) =>
        [r.dosage, r.frequency, r.durationDays ? `${r.durationDays} ngày` : '']
          .filter(Boolean)
          .join(' · ') ||
        r.instruction ||
        '—',
    },
  ];

  const invoiceColumns: ColumnsType<InvoiceDetailItem> = [
    { title: 'Hạng mục', dataIndex: 'itemName', key: 'itemName' },
    { title: 'SL', dataIndex: 'quantity', key: 'quantity', width: 55 },
    {
      title: 'BHYT',
      dataIndex: 'insuranceAmount',
      key: 'insuranceAmount',
      align: 'right',
      render: (v: number) => (
        <span style={{ color: '#389e0d' }}>
          <MoneyText value={v} />
        </span>
      ),
    },
    {
      title: 'Thành tiền',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      render: (v: number) => <MoneyText value={v} strong />,
    },
  ];

  const record = recordQuery.data;
  const invoice = invoiceQuery.data;
  const temperature = record?.temperature ?? record?.temperatureC ?? null;
  const bloodPressure =
    record?.bloodPressure ??
    (record?.systolicBp && record?.diastolicBp
      ? `${record.systolicBp}/${record.diastolicBp}`
      : null);

  return (
    <div style={{ maxWidth: 880, margin: '0 auto' }}>
      <PageHeader
        title="Chi tiết lượt khám"
        extra={
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/my-history')}>
            Quay lại
          </Button>
        }
      />

      {(recordErr || invoiceErr) && (
        <Alert
          type="error"
          showIcon
          message={recordErr?.message ?? invoiceErr?.message}
          style={{ marginBottom: 16 }}
        />
      )}

      {recordQuery.isLoading ? (
        <div style={{ textAlign: 'center', padding: 48 }}>
          <Spin size="large" />
        </div>
      ) : (
        <Card size="small">
          <Tabs
            items={[
              {
                key: 'record',
                label: 'Bệnh án tóm tắt',
                children: record ? (
                  <Descriptions size="small" bordered column={{ xs: 1, sm: 2 }}>
                    <Descriptions.Item label="Trạng thái">
                      <StatusTag status={record.status} />
                    </Descriptions.Item>
                    <Descriptions.Item label="Chẩn đoán ICD-10">
                      {record.icd10Code ? (
                        <Tag color="blue">
                          {record.icd10Code}
                          {record.icd10Name ? ` - ${record.icd10Name}` : ''}
                        </Tag>
                      ) : (
                        '—'
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label="Nhiệt độ / Mạch">
                      {temperature ?? '—'} °C · {record.heartRate ?? '—'} lần/phút
                    </Descriptions.Item>
                    <Descriptions.Item label="Huyết áp / BMI">
                      {bloodPressure ?? '—'} · BMI: {record.bmi ?? '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Triệu chứng" span={2}>
                      {record.symptoms || '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Chẩn đoán chi tiết" span={2}>
                      {record.diagnosisNote || '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Kết luận & dặn dò" span={2}>
                      {record.conclusion || '—'}
                    </Descriptions.Item>
                  </Descriptions>
                ) : (
                  <Empty description="Không có dữ liệu bệnh án" />
                ),
              },
              {
                key: 'prescription',
                label: 'Đơn thuốc',
                children:
                  prescriptionItems.length > 0 ? (
                    <Table<PrescriptionDetailItem>
                      rowKey="id"
                      size="small"
                      pagination={false}
                      columns={prescriptionColumns}
                      dataSource={prescriptionItems}
                      scroll={{ x: 420 }}
                    />
                  ) : (
                    <Empty description="Không có đơn thuốc cho lượt khám này" />
                  ),
              },
              {
                key: 'invoice',
                label: 'Hóa đơn',
                children: invoiceQuery.isLoading ? (
                  <Spin />
                ) : invoice ? (
                  <div>
                    <Descriptions
                      size="small"
                      bordered
                      column={{ xs: 1, sm: 2 }}
                      style={{ marginBottom: 12 }}
                    >
                      <Descriptions.Item label="Mã hóa đơn">
                        <Typography.Text code>{invoice.invoiceCode}</Typography.Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Trạng thái">
                        <StatusTag status={invoice.status} />
                      </Descriptions.Item>
                      <Descriptions.Item label="Ngày lập">
                        {dayjs(invoice.createdAt).format('DD/MM/YYYY HH:mm')}
                      </Descriptions.Item>
                      <Descriptions.Item label="BHYT giảm">
                        <span style={{ color: '#389e0d' }}>
                          <MoneyText value={invoice.insuranceAmount} />
                        </span>
                      </Descriptions.Item>
                    </Descriptions>

                    <Table<InvoiceDetailItem>
                      rowKey="id"
                      size="small"
                      pagination={false}
                      columns={invoiceColumns}
                      dataSource={invoice.details ?? []}
                      scroll={{ x: 420 }}
                    />

                    <div
                      style={{
                        marginTop: 12,
                        textAlign: 'right',
                        fontSize: 15,
                        color: '#cf1322',
                      }}
                    >
                      Tổng thực trả: <MoneyText value={invoice.totalAmount} strong />
                    </div>
                  </div>
                ) : (
                  <Empty description="Chưa có thông tin hóa đơn" />
                ),
              },
            ]}
          />
        </Card>
      )}
    </div>
  );
}

export default VisitDetailPage;
