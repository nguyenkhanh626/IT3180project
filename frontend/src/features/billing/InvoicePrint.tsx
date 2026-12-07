import { PrinterOutlined } from '@ant-design/icons';
import { Button, Descriptions, Divider, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import PrintLayout from '@/components/PrintLayout';
import { InvoiceItemType, PaymentMethod } from '@/shared/types/enums';
import type { Invoice, InvoiceDetailItem } from '@/shared/types/models';
import { formatCurrency } from '@/shared/utils/format';

const ITEM_TYPE_LABEL: Record<InvoiceItemType, string> = {
  [InvoiceItemType.Consultation]: 'Tiền khám',
  [InvoiceItemType.Service]: 'Cận lâm sàng',
  [InvoiceItemType.Medicine]: 'Thuốc',
};

const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  [PaymentMethod.Cash]: 'Tiền mặt',
  [PaymentMethod.Transfer]: 'Chuyển khoản',
};

interface InvoicePrintProps {
  invoice: Invoice;
}

export function InvoicePrint({ invoice }: InvoicePrintProps) {
  const columns: ColumnsType<InvoiceDetailItem> = [
    {
      title: 'STT',
      key: 'index',
      width: 50,
      render: (_, __, idx) => idx + 1,
    },
    {
      title: 'Loại',
      dataIndex: 'itemType',
      key: 'itemType',
      width: 110,
      render: (t: InvoiceItemType) => ITEM_TYPE_LABEL[t] ?? t,
    },
    {
      title: 'Tên dịch vụ / thuốc',
      dataIndex: 'itemName',
      key: 'itemName',
    },
    {
      title: 'SL',
      dataIndex: 'quantity',
      key: 'quantity',
      align: 'right',
      width: 60,
    },
    {
      title: 'Đơn giá',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      align: 'right',
      width: 110,
      render: (v: number) => formatCurrency(v),
    },
    {
      title: 'BHYT trả',
      dataIndex: 'insuranceAmount',
      key: 'insuranceAmount',
      align: 'right',
      width: 110,
      render: (v: number) => formatCurrency(v),
    },
    {
      title: 'Thành tiền',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      width: 120,
      render: (v: number) => formatCurrency(v),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>
          In hóa đơn
        </Button>
      </div>

      <PrintLayout>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <Typography.Title level={4} style={{ margin: 0 }}>
            PHÒNG KHÁM ĐA KHOA NGOẠI TRÚ
          </Typography.Title>
          <Typography.Text type="secondary">
            123 Giải Phóng, Hai Bà Trưng, Hà Nội · Hotline: 1900 1234
          </Typography.Text>
          <Typography.Title level={3} style={{ marginTop: 12, marginBottom: 4 }}>
            HÓA ĐƠN VIỆN PHÍ
          </Typography.Title>
          <Typography.Text strong>Mã hóa đơn: {invoice.invoiceCode}</Typography.Text>
        </div>

        <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label="Bệnh nhân">
            <strong>{invoice.patient.fullName}</strong> ({invoice.patient.patientCode})
          </Descriptions.Item>
          <Descriptions.Item label="Ngày sinh">
            {invoice.patient.dob
              ? dayjs(invoice.patient.dob, 'YYYY-MM-DD').format('DD/MM/YYYY')
              : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Số điện thoại">
            {invoice.patient.phone ?? '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Thẻ BHYT">
            {invoice.patient.insuranceCode
              ? `${invoice.patient.insuranceCode} (${invoice.patient.insuranceRate}%)`
              : 'Không có'}
          </Descriptions.Item>
          <Descriptions.Item label="Bác sĩ khám">{invoice.doctorName ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Ngày lập">
            {dayjs(invoice.createdAt).format('DD/MM/YYYY HH:mm')}
          </Descriptions.Item>
        </Descriptions>

        <Table<InvoiceDetailItem>
          rowKey="id"
          size="small"
          bordered
          pagination={false}
          columns={columns}
          dataSource={invoice.details ?? []}
        />

        <div
          style={{
            marginTop: 16,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 4,
          }}
        >
          <div>
            Tổng chi phí: <strong>{formatCurrency(invoice.subtotal)}</strong>
          </div>
          <div>
            Quỹ BHYT chi trả: <strong>-{formatCurrency(invoice.insuranceAmount)}</strong>
          </div>
          <div style={{ fontSize: 16 }}>
            Bệnh nhân thực trả:{' '}
            <strong style={{ color: '#cf1322' }}>{formatCurrency(invoice.totalAmount)}</strong>
          </div>
          {invoice.paymentMethod && (
            <div>
              Hình thức thanh toán: <strong>{PAYMENT_METHOD_LABEL[invoice.paymentMethod]}</strong>
            </div>
          )}
        </div>

        <Divider />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            textAlign: 'center',
            padding: '8px 24px 36px',
          }}
        >
          <div>
            <strong>Người nộp tiền</strong>
            <div>
              <Typography.Text type="secondary">(Ký, ghi rõ họ tên)</Typography.Text>
            </div>
          </div>
          <div>
            <strong>Người thu tiền</strong>
            <div>
              <Typography.Text type="secondary">
                {invoice.cashierName ?? '(Ký, ghi rõ họ tên)'}
              </Typography.Text>
            </div>
          </div>
        </div>
      </PrintLayout>
    </div>
  );
}
