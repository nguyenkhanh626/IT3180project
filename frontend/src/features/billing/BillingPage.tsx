import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import {
  App as AntdApp,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Radio,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import MoneyText from '@/components/MoneyText';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { ApiError } from '@/shared/api/client';
import { InvoiceItemType, InvoiceStatus, PaymentMethod } from '@/shared/types/enums';
import type { InvoiceDetailItem, InvoiceListItem } from '@/shared/types/models';
import { formatCurrency } from '@/shared/utils/format';
import { InvoicePrint } from './InvoicePrint';
import {
  useCancelInvoiceMutation,
  useInvoiceDetailQuery,
  useInvoicesQuery,
  usePayInvoiceMutation,
} from './useInvoices';

const ITEM_TYPE_TAG: Record<InvoiceItemType, { color: string; label: string }> = {
  [InvoiceItemType.Consultation]: { color: 'blue', label: 'Tiền khám' },
  [InvoiceItemType.Service]: { color: 'purple', label: 'CLS' },
  [InvoiceItemType.Medicine]: { color: 'cyan', label: 'Thuốc' },
};

export function BillingPage() {
  const { message } = AntdApp.useApp();
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(() => dayjs());
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | undefined>();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);

  const [payForm] = Form.useForm<{ method: PaymentMethod }>();
  const [cancelForm] = Form.useForm<{ reason: string; dropMedicines: boolean }>();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching } = useInvoicesQuery({
    date: selectedDate ? selectedDate.format('YYYY-MM-DD') : undefined,
    status: statusFilter,
    q: debouncedQ || undefined,
    page,
    limit,
  });

  const { data: detailInvoice, isLoading: detailLoading } =
    useInvoiceDetailQuery(selectedInvoiceId);

  const payMutation = usePayInvoiceMutation();
  const cancelMutation = useCancelInvoiceMutation();

  const handlePaySubmit = async (values: { method: PaymentMethod }) => {
    if (!detailInvoice) return;
    try {
      await payMutation.mutateAsync({
        id: detailInvoice.id,
        payload: {
          method: values.method,
          amount: detailInvoice.totalAmount,
        },
      });
      message.success(`Đã thu tiền hóa đơn ${detailInvoice.invoiceCode}`);
      setPayModalOpen(false);
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Thu tiền hóa đơn thất bại.');
    }
  };

  const handleCancelSubmit = async (values: { reason: string; dropMedicines: boolean }) => {
    if (!detailInvoice) return;
    try {
      const res = await cancelMutation.mutateAsync({
        id: detailInvoice.id,
        payload: {
          reason: values.reason.trim(),
          dropMedicines: Boolean(values.dropMedicines),
        },
      });
      message.success(
        res.replacementInvoice
          ? `Đã hủy hóa đơn cũ và tạo hóa đơn mới ${res.replacementInvoice.invoiceCode}`
          : `Đã hủy hóa đơn ${detailInvoice.invoiceCode}`,
      );
      setCancelModalOpen(false);
      cancelForm.resetFields();
      if (res.replacementInvoice) {
        setSelectedInvoiceId(res.replacementInvoice.id);
      }
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Hủy hóa đơn thất bại.');
    }
  };

  const columns: ColumnsType<InvoiceListItem> = [
    {
      title: 'Mã hóa đơn',
      dataIndex: 'invoiceCode',
      key: 'invoiceCode',
      width: 170,
      render: (code: string) => <Typography.Text code>{code}</Typography.Text>,
    },
    {
      title: 'Bệnh nhân',
      key: 'patient',
      render: (_, record) => (
        <div>
          <div>
            <strong>{record.patient.fullName}</strong>
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {record.patient.patientCode} · {record.patient.phone ?? '—'}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Ngày lập',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 145,
      render: (val: string) => dayjs(val).format('DD/MM/YYYY HH:mm'),
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'subtotal',
      key: 'subtotal',
      align: 'right',
      width: 130,
      render: (v: number) => <MoneyText value={v} />,
    },
    {
      title: 'BHYT giảm',
      dataIndex: 'insuranceAmount',
      key: 'insuranceAmount',
      align: 'right',
      width: 130,
      render: (v: number) => (
        <span style={{ color: '#389e0d' }}>
          <MoneyText value={v} />
        </span>
      ),
    },
    {
      title: 'Khách phải trả',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      width: 140,
      render: (v: number) => <MoneyText value={v} strong />,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 135,
      render: (s: InvoiceStatus) => <StatusTag status={s} />,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 105,
      render: (_, record) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => setSelectedInvoiceId(record.id)}>
          Chi tiết
        </Button>
      ),
    },
  ];

  const detailColumns: ColumnsType<InvoiceDetailItem> = [
    {
      title: 'Loại',
      dataIndex: 'itemType',
      key: 'itemType',
      width: 105,
      render: (t: InvoiceItemType) => {
        const cfg = ITEM_TYPE_TAG[t] ?? { color: 'default', label: t };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: 'Tên hạng mục',
      dataIndex: 'itemName',
      key: 'itemName',
    },
    {
      title: 'SL',
      dataIndex: 'quantity',
      key: 'quantity',
      align: 'right',
      width: 55,
    },
    {
      title: 'Đơn giá',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      align: 'right',
      width: 110,
      render: (v: number) => <MoneyText value={v} />,
    },
    {
      title: 'BHYT chi trả',
      dataIndex: 'insuranceAmount',
      key: 'insuranceAmount',
      align: 'right',
      width: 115,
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
      width: 115,
      render: (v: number) => <MoneyText value={v} strong />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Thu phí & Hóa đơn"
        description="Theo dõi hóa đơn phát sinh sau khi bác sĩ chốt bệnh án, thu tiền và in phiếu thu"
      />

      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <DatePicker
            allowClear
            value={selectedDate}
            format="DD/MM/YYYY"
            placeholder="Tất cả ngày"
            onChange={(val) => {
              setSelectedDate(val);
              setPage(1);
            }}
          />
          <Select
            allowClear
            style={{ width: 180 }}
            placeholder="Tất cả trạng thái"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={[
              { value: InvoiceStatus.Issued, label: 'Chờ thanh toán' },
              { value: InvoiceStatus.Paid, label: 'Đã thanh toán' },
              { value: InvoiceStatus.Cancelled, label: 'Đã hủy' },
            ]}
          />
          <Input.Search
            allowClear
            style={{ width: 320 }}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onSearch={(val) => {
              setDebouncedQ(val.trim());
              setPage(1);
            }}
            placeholder="Tìm theo mã HĐ, tên hoặc SĐT bệnh nhân..."
          />
        </Space>

        <Table<InvoiceListItem>
          rowKey="id"
          columns={columns}
          dataSource={data?.data ?? []}
          loading={isLoading || isFetching}
          scroll={{ x: 960 }}
          locale={{
            emptyText: <Empty description="Không có hóa đơn phù hợp" />,
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total: data?.meta.total ?? 0,
            showSizeChanger: true,
            showTotal: (total) => `Tổng ${total} hóa đơn`,
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setLimit(nextSize);
            },
          }}
        />
      </Card>

      <Drawer
        title={
          detailInvoice ? `Chi tiết hóa đơn · ${detailInvoice.invoiceCode}` : 'Chi tiết hóa đơn'
        }
        width={720}
        open={Boolean(selectedInvoiceId)}
        onClose={() => setSelectedInvoiceId(null)}
        loading={detailLoading}
        extra={
          detailInvoice && (
            <Space>
              <Button icon={<PrinterOutlined />} onClick={() => setPrintModalOpen(true)}>
                In hóa đơn
              </Button>
              {detailInvoice.status === InvoiceStatus.Issued && (
                <>
                  <Button
                    danger
                    icon={<CloseCircleOutlined />}
                    onClick={() => {
                      cancelForm.resetFields();
                      setCancelModalOpen(true);
                    }}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="primary"
                    icon={<CheckCircleOutlined />}
                    onClick={() => {
                      payForm.setFieldsValue({ method: PaymentMethod.Cash });
                      setPayModalOpen(true);
                    }}
                  >
                    Thu tiền
                  </Button>
                </>
              )}
            </Space>
          )
        }
      >
        {detailInvoice && (
          <>
            <Descriptions size="small" column={2} bordered>
              <Descriptions.Item label="Trạng thái">
                <StatusTag status={detailInvoice.status} />
              </Descriptions.Item>
              <Descriptions.Item label="Ngày lập">
                {dayjs(detailInvoice.createdAt).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              <Descriptions.Item label="Bệnh nhân">
                <strong>{detailInvoice.patient.fullName}</strong> (
                {detailInvoice.patient.patientCode})
              </Descriptions.Item>
              <Descriptions.Item label="SĐT">
                {detailInvoice.patient.phone ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="BHYT">
                {detailInvoice.patient.insuranceCode
                  ? `${detailInvoice.patient.insuranceCode} (${detailInvoice.patient.insuranceRate}%)`
                  : 'Không có'}
              </Descriptions.Item>
              <Descriptions.Item label="Bác sĩ khám">
                {detailInvoice.doctorName ?? '—'}
              </Descriptions.Item>
            </Descriptions>

            <Divider orientation="left">Bảng kê chi tiết</Divider>

            <Table<InvoiceDetailItem>
              rowKey="id"
              size="small"
              pagination={false}
              columns={detailColumns}
              dataSource={detailInvoice.details ?? []}
              scroll={{ x: 560 }}
            />

            <div
              style={{
                marginTop: 16,
                padding: 16,
                background: '#fafafa',
                borderRadius: 6,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 6,
              }}
            >
              <div>
                Tổng tiền: <MoneyText value={detailInvoice.subtotal} strong />
              </div>
              <div style={{ color: '#389e0d' }}>
                BHYT giảm: <MoneyText value={detailInvoice.insuranceAmount} strong />
              </div>
              <div style={{ fontSize: 16, color: '#cf1322' }}>
                Khách phải trả: <MoneyText value={detailInvoice.totalAmount} strong />
              </div>
            </div>
          </>
        )}
      </Drawer>

      <Modal
        title="Xác nhận thu tiền"
        open={payModalOpen}
        onCancel={() => setPayModalOpen(false)}
        onOk={() => payForm.submit()}
        okText="Xác nhận đã thu tiền"
        cancelText="Đóng"
        confirmLoading={payMutation.isPending}
      >
        {detailInvoice && (
          <Form
            form={payForm}
            layout="vertical"
            onFinish={(vals) => void handlePaySubmit(vals)}
            initialValues={{ method: PaymentMethod.Cash }}
          >
            <div style={{ marginBottom: 16 }}>
              Số tiền cần thu:{' '}
              <Typography.Title level={4} style={{ margin: '4px 0', color: '#cf1322' }}>
                {formatCurrency(detailInvoice.totalAmount)}
              </Typography.Title>
            </div>
            <Form.Item
              label="Phương thức thanh toán"
              name="method"
              rules={[{ required: true, message: 'Vui lòng chọn phương thức' }]}
            >
              <Radio.Group>
                <Radio.Button value={PaymentMethod.Cash}>Tiền mặt</Radio.Button>
                <Radio.Button value={PaymentMethod.Transfer}>Chuyển khoản</Radio.Button>
              </Radio.Group>
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title="Hủy hóa đơn"
        open={cancelModalOpen}
        onCancel={() => setCancelModalOpen(false)}
        onOk={() => cancelForm.submit()}
        okText="Xác nhận hủy"
        okButtonProps={{ danger: true }}
        cancelText="Đóng"
        confirmLoading={cancelMutation.isPending}
      >
        <Form
          form={cancelForm}
          layout="vertical"
          onFinish={(vals) => void handleCancelSubmit(vals)}
          initialValues={{ dropMedicines: false }}
        >
          <Form.Item
            label="Lý do hủy hóa đơn"
            name="reason"
            rules={[{ required: true, message: 'Bắt buộc nhập lý do hủy' }]}
          >
            <Input.TextArea rows={3} placeholder="Ví dụ: Bệnh nhân không mua thuốc tại quầy" />
          </Form.Item>
          <Form.Item name="dropMedicines" valuePropName="checked">
            <Checkbox>
              Bỏ phần thuốc (hủy đơn thuốc và sinh lại hóa đơn mới không có thuốc)
            </Checkbox>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Xem trước & In hóa đơn"
        width={820}
        open={printModalOpen}
        footer={null}
        onCancel={() => setPrintModalOpen(false)}
        destroyOnClose
      >
        {detailInvoice && <InvoicePrint invoice={detailInvoice} />}
      </Modal>
    </div>
  );
}

export default BillingPage;
