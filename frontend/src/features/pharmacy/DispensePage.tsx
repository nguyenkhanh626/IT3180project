import {
  CheckCircleOutlined,
  EyeOutlined,
  PrinterOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Modal,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useState } from 'react';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { ApiError } from '@/shared/api/client';
import { PrescriptionStatus } from '@/shared/types/enums';
import type {
  DispensePrescriptionResponse,
  DispensedMedicineSummary,
  PrescriptionDetailItem,
  PrescriptionListItem,
} from '@/shared/types/models';
import { formatDate, formatDateTime } from '@/shared/utils/format';
import { PrescriptionPrint } from './PrescriptionPrint';
import {
  useDispensePrescriptionMutation,
  usePrescriptionDetailQuery,
  usePrescriptionsQuery,
} from './usePharmacy';

export function DispensePage() {
  const { message } = AntdApp.useApp();

  const [activeTab, setActiveTab] = useState<'pending' | 'dispensed'>('pending');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState<string | null>(null);
  const [dispenseResult, setDispenseResult] = useState<DispensePrescriptionResponse | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);

  const queryStatus =
    activeTab === 'pending' ? PrescriptionStatus.Issued : PrescriptionStatus.Dispensed;
  const todayStr = dayjs().format('YYYY-MM-DD');

  const {
    data: listData,
    isLoading: listLoading,
    isFetching: listFetching,
    isError: listError,
    error: listErrorObj,
    refetch,
  } = usePrescriptionsQuery({
    status: queryStatus,
    date: activeTab === 'dispensed' ? todayStr : undefined,
    page,
    limit,
  });

  const {
    data: detailData,
    isLoading: detailLoading,
    isError: detailError,
    error: detailErrorObj,
  } = usePrescriptionDetailQuery(selectedPrescriptionId);

  const dispenseMutation = useDispensePrescriptionMutation();

  const handleOpenDrawer = (id: string) => {
    setDispenseResult(null);
    setSelectedPrescriptionId(id);
  };

  const handleDispense = async () => {
    if (!detailData) return;
    try {
      const result = await dispenseMutation.mutateAsync(detailData.id);
      setDispenseResult(result);
      message.success('Đã cấp phát thuốc theo FEFO thành công.');
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Cấp phát thuốc thất bại.');
    }
  };

  const listColumns: ColumnsType<PrescriptionListItem> = [
    {
      title: 'Bệnh nhân',
      key: 'patient',
      render: (_, row) => (
        <div>
          <Typography.Text strong>{row.patient.fullName}</Typography.Text>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {row.patient.patientCode}
              {row.patient.phone ? ` · ${row.patient.phone}` : ''}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Bác sĩ kê',
      dataIndex: 'doctorName',
      key: 'doctorName',
      render: (name: string | null) => name ?? '—',
    },
    {
      title: 'Số thuốc',
      dataIndex: 'itemCount',
      key: 'itemCount',
      align: 'center',
      width: 100,
      render: (count: number) => <Tag>{count} loại</Tag>,
    },
    {
      title: 'Thanh toán hóa đơn',
      dataIndex: 'invoiceStatus',
      key: 'invoiceStatus',
      width: 165,
      render: (invoiceStatus: string | null, row) =>
        row.isPaid || invoiceStatus === 'paid' ? (
          <Tag color="green">Đã thanh toán</Tag>
        ) : (
          <Tag color="red">Chưa thanh toán</Tag>
        ),
    },
    {
      title: 'Trạng thái đơn',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: activeTab === 'pending' ? 'Ngày phát hành' : 'Ngày cấp phát',
      key: 'time',
      width: 160,
      render: (_, row) =>
        formatDateTime(activeTab === 'pending' ? (row.issuedAt ?? row.createdAt) : row.dispensedAt),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      render: (_, row) => (
        <Button
          size="small"
          type="primary"
          ghost
          icon={<EyeOutlined />}
          onClick={() => handleOpenDrawer(row.id)}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  const detailItems = detailData?.items ?? detailData?.details ?? [];
  const detailItemColumns: ColumnsType<PrescriptionDetailItem> = [
    {
      title: 'Thuốc',
      key: 'medicineName',
      render: (_, row) => (
        <div>
          <Typography.Text strong>{row.medicineName}</Typography.Text>
          {row.medicineCode ? (
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {row.medicineCode}
              </Typography.Text>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'SL kê',
      key: 'quantity',
      width: 90,
      align: 'right',
      render: (_, row) => (
        <strong>
          {row.quantity} {row.unit ?? ''}
        </strong>
      ),
    },
    {
      title: 'Tồn khả dụng',
      dataIndex: 'availableStock',
      key: 'availableStock',
      width: 115,
      align: 'right',
      render: (stock: number | undefined, row) => {
        if (stock === undefined) return '—';
        const enough = stock >= row.quantity;
        return <Tag color={enough ? 'green' : 'red'}>{stock}</Tag>;
      },
    },
    {
      title: 'Liều dùng',
      dataIndex: 'dosage',
      key: 'dosage',
      render: (dosage?: string | null) => dosage ?? '—',
    },
    {
      title: 'Hướng dẫn',
      key: 'instruction',
      render: (_, row) => row.instruction ?? row.usageNote ?? '—',
    },
  ];

  const isPaid = Boolean(detailData?.isPaid || detailData?.invoiceStatus === 'paid');
  const canDispense = detailData?.status === PrescriptionStatus.Issued && isPaid;

  const dispensedColumns: ColumnsType<DispensedMedicineSummary> = [
    { title: 'Mã thuốc', dataIndex: 'medicineCode', key: 'medicineCode', width: 100 },
    { title: 'Tên thuốc', dataIndex: 'medicineName', key: 'medicineName' },
    {
      title: 'Tổng SL phát',
      key: 'requestedQuantity',
      width: 110,
      render: (_, row) => `${row.requestedQuantity} ${row.unit}`,
    },
    {
      title: 'Các lô đã xuất (FEFO)',
      key: 'batches',
      render: (_, row) => (
        <Space direction="vertical" size={2}>
          {row.batches.map((b) => (
            <Tag key={b.batchId} color="cyan">
              {b.batchNo} (HSD: {formatDate(b.expiryDate)}): {b.qty} {row.unit}
            </Tag>
          ))}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Đơn thuốc chờ phát"
        description="Kiểm tra thanh toán và cấp phát thuốc theo thuật toán FEFO (lô hết hạn trước xuất trước)"
        extra={
          <Button icon={<ReloadOutlined />} loading={listFetching} onClick={() => void refetch()}>
            Làm mới
          </Button>
        }
      />

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={(key) => {
            setActiveTab(key as 'pending' | 'dispensed');
            setPage(1);
          }}
          items={[
            { key: 'pending', label: 'Đơn chờ phát' },
            { key: 'dispensed', label: 'Đã phát hôm nay' },
          ]}
        />

        {listError ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message={
              listErrorObj instanceof ApiError
                ? listErrorObj.message
                : 'Không tải được danh sách đơn thuốc.'
            }
          />
        ) : null}

        <Table<PrescriptionListItem>
          rowKey="id"
          loading={listLoading}
          columns={listColumns}
          dataSource={listData?.data ?? []}
          locale={{
            emptyText: (
              <Empty
                description={
                  activeTab === 'pending'
                    ? 'Không có đơn thuốc nào đang chờ phát'
                    : 'Chưa có đơn thuốc nào đã phát'
                }
              />
            ),
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total: listData?.meta.total ?? 0,
            showSizeChanger: true,
            onChange: (nextPage, nextLimit) => {
              setPage(nextPage);
              setLimit(nextLimit);
            },
          }}
        />
      </Card>

      <Drawer
        title="Chi tiết đơn thuốc & Cấp phát FEFO"
        open={Boolean(selectedPrescriptionId)}
        width={760}
        onClose={() => {
          setSelectedPrescriptionId(null);
          setDispenseResult(null);
        }}
        destroyOnClose
      >
        {detailError ? (
          <Alert
            type="error"
            showIcon
            message={
              detailErrorObj instanceof ApiError
                ? detailErrorObj.message
                : 'Không tải được chi tiết đơn thuốc.'
            }
          />
        ) : null}

        {detailData ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions size="small" bordered column={2}>
              <Descriptions.Item label="Bệnh nhân">
                <strong>{detailData.patientName ?? '—'}</strong>
                {detailData.patientCode ? ` (${detailData.patientCode})` : ''}
              </Descriptions.Item>
              <Descriptions.Item label="Bác sĩ kê">
                {detailData.doctorName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái đơn">
                <StatusTag status={detailData.status} />
              </Descriptions.Item>
              <Descriptions.Item label="Thanh toán hóa đơn">
                {isPaid ? (
                  <Tag color="green">Đã thanh toán</Tag>
                ) : (
                  <Tag color="red">Chưa thanh toán</Tag>
                )}
              </Descriptions.Item>
              {detailData.note ? (
                <Descriptions.Item label="Ghi chú" span={2}>
                  {detailData.note}
                </Descriptions.Item>
              ) : null}
            </Descriptions>

            {detailData.status === PrescriptionStatus.Issued && !isPaid ? (
              <Alert
                type="warning"
                showIcon
                message="Hóa đơn của lượt khám chưa được thanh toán (BR-13). Cần lễ tân thu tiền trước khi phát thuốc."
              />
            ) : null}

            <Table<PrescriptionDetailItem>
              rowKey="id"
              size="small"
              loading={detailLoading}
              pagination={false}
              columns={detailItemColumns}
              dataSource={detailItems}
            />

            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button icon={<PrinterOutlined />} onClick={() => setPrintModalOpen(true)}>
                In đơn thuốc
              </Button>
              {detailData.status === PrescriptionStatus.Issued ? (
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  disabled={!canDispense}
                  loading={dispenseMutation.isPending}
                  onClick={() => void handleDispense()}
                >
                  Phát thuốc (FEFO)
                </Button>
              ) : null}
            </Space>

            {dispenseResult ? (
              <>
                <Divider style={{ margin: '8px 0' }} />
                <Alert
                  type="success"
                  showIcon
                  message="Đã cấp phát thành công — chi tiết phân bổ lô theo FEFO:"
                />
                <Table<DispensedMedicineSummary>
                  rowKey="medicineId"
                  size="small"
                  pagination={false}
                  columns={dispensedColumns}
                  dataSource={dispenseResult.items}
                />
              </>
            ) : null}
          </Space>
        ) : null}
      </Drawer>

      <Modal
        title="Xem trước & In đơn thuốc"
        open={printModalOpen}
        onCancel={() => setPrintModalOpen(false)}
        footer={null}
        width={920}
        destroyOnClose
      >
        {detailData ? <PrescriptionPrint prescription={detailData} /> : null}
      </Modal>
    </div>
  );
}
