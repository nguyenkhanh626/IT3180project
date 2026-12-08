import {
  AlertOutlined,
  DeleteOutlined,
  EditOutlined,
  ImportOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
  StopOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App as AntdApp,
  Badge,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import MoneyText from '@/components/MoneyText';
import PageHeader from '@/components/PageHeader';
import { ApiError } from '@/shared/api/client';
import { getMedicines } from '@/shared/api/medicines.api';
import type {
  BatchAlertItem,
  LowStockAlertItem,
  Medicine,
  MedicineBatch,
} from '@/shared/types/models';
import { formatCurrency, formatDate, formatDateTime } from '@/shared/utils/format';
import {
  useCreateMedicineMutation,
  useImportInventoryMutation,
  useInventoryAlertsQuery,
  useMedicineBatchesQuery,
  useMedicineCategoriesQuery,
  useMedicinesQuery,
  useUpdateMedicineMutation,
} from './usePharmacy';

interface MedicineFormValues {
  code: string;
  name: string;
  activeIngredient?: string;
  unit: string;
  price: number;
  minStock: number;
  insuranceCovered: boolean;
  manufacturer?: string;
  category?: string;
  isActive: boolean;
}

interface ImportFormValues {
  supplier?: string;
  items: Array<{
    medicineId: string;
    batchNo: string;
    expiryDate: Dayjs;
    quantity: number;
    importPrice: number;
  }>;
}

function MedicineBatchesPanel({ medicineId }: { medicineId: string }) {
  const { data: batches, isLoading, isError, error } = useMedicineBatchesQuery(medicineId);

  if (isError) {
    return (
      <Alert
        type="error"
        showIcon
        message={error instanceof ApiError ? error.message : 'Không tải được danh sách lô thuốc.'}
      />
    );
  }

  const columns: ColumnsType<MedicineBatch> = [
    { title: 'Số lô', dataIndex: 'batchNo', key: 'batchNo' },
    {
      title: 'Hạn dùng',
      dataIndex: 'expiryDate',
      key: 'expiryDate',
      render: (value: string) => {
        const diffDays = dayjs(value).startOf('day').diff(dayjs().startOf('day'), 'day');
        let tagColor = 'green';
        let label = 'Còn hạn';
        if (diffDays < 0) {
          tagColor = 'red';
          label = 'Đã hết hạn';
        } else if (diffDays < 90) {
          tagColor = 'orange';
          label = `Cận date (${diffDays} ngày)`;
        }
        return (
          <Space size="small">
            <span>{formatDate(value)}</span>
            <Tag color={tagColor}>{label}</Tag>
          </Space>
        );
      },
    },
    {
      title: 'Tồn còn lại / Ban đầu',
      key: 'quantity',
      render: (_, row) => (
        <span>
          <strong>{row.quantityRemaining}</strong> / {row.quantityInitial}
        </span>
      ),
    },
    {
      title: 'Giá nhập',
      dataIndex: 'importPrice',
      key: 'importPrice',
      align: 'right',
      render: (value: number) => <MoneyText value={value} />,
    },
    {
      title: 'Ngày nhập',
      dataIndex: 'importedAt',
      key: 'importedAt',
      render: (value: string) => formatDateTime(value),
    },
  ];

  return (
    <Table<MedicineBatch>
      rowKey="id"
      size="small"
      loading={isLoading}
      pagination={false}
      columns={columns}
      dataSource={batches ?? []}
      locale={{ emptyText: <Empty description="Chưa có lô nhập kho nào" /> }}
    />
  );
}

export function InventoryPage() {
  const { message } = AntdApp.useApp();

  // Tab Danh muc thuoc
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>();
  const [includeInactive, setIncludeInactive] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Drawer tao/sua thuoc
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [medicineForm] = Form.useForm<MedicineFormValues>();

  // Tab Nhap kho
  const [importForm] = Form.useForm<ImportFormValues>();
  const [medicineOptions, setMedicineOptions] = useState<Array<{ label: string; value: string }>>(
    [],
  );
  const [searchingMedicines, setSearchingMedicines] = useState(false);
  const [lastImportMessage, setLastImportMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    void getMedicines({ limit: 30 }).then((res) => {
      if (!active) return;
      setMedicineOptions(
        res.data.map((m) => ({
          value: m.id,
          label: `${m.code} - ${m.name} (${m.unit}) | Tồn: ${m.availableStock}`,
        })),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const {
    data: medicinesData,
    isLoading: medicinesLoading,
    isError: medicinesError,
    error: medicinesErrObj,
  } = useMedicinesQuery({
    q: debouncedQ || undefined,
    category: categoryFilter,
    includeInactive,
    page,
    limit,
  });

  const { data: categories } = useMedicineCategoriesQuery();
  const {
    data: alertsData,
    isLoading: alertsLoading,
    isError: alertsError,
    error: alertsErrObj,
  } = useInventoryAlertsQuery();

  const createMutation = useCreateMedicineMutation();
  const updateMutation = useUpdateMedicineMutation();
  const importMutation = useImportInventoryMutation();

  const handleOpenCreate = () => {
    setEditingMedicine(null);
    medicineForm.resetFields();
    medicineForm.setFieldsValue({
      unit: 'viên',
      price: 0,
      minStock: 0,
      insuranceCovered: false,
      isActive: true,
    });
    setDrawerOpen(true);
  };

  const handleOpenEdit = (record: Medicine) => {
    setEditingMedicine(record);
    medicineForm.setFieldsValue({
      code: record.code,
      name: record.name,
      activeIngredient: record.activeIngredient ?? undefined,
      unit: record.unit,
      price: record.price,
      minStock: record.minStock,
      insuranceCovered: record.insuranceCovered,
      manufacturer: record.manufacturer ?? undefined,
      category: record.category ?? undefined,
      isActive: record.isActive,
    });
    setDrawerOpen(true);
  };

  const handleMedicineSubmit = async (values: MedicineFormValues) => {
    try {
      if (editingMedicine) {
        await updateMutation.mutateAsync({
          id: editingMedicine.id,
          payload: {
            code: values.code.trim(),
            name: values.name.trim(),
            activeIngredient: values.activeIngredient?.trim(),
            unit: values.unit.trim(),
            price: values.price,
            minStock: values.minStock,
            insuranceCovered: values.insuranceCovered,
            manufacturer: values.manufacturer?.trim(),
            category: values.category?.trim(),
            isActive: values.isActive,
          },
        });
        message.success(`Đã cập nhật thuốc ${values.name}`);
      } else {
        await createMutation.mutateAsync({
          code: values.code.trim(),
          name: values.name.trim(),
          activeIngredient: values.activeIngredient?.trim(),
          unit: values.unit.trim(),
          price: values.price,
          minStock: values.minStock,
          insuranceCovered: values.insuranceCovered,
          manufacturer: values.manufacturer?.trim(),
          category: values.category?.trim(),
        });
        message.success(`Đã thêm thuốc ${values.name}`);
      }
      setDrawerOpen(false);
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Lưu thông tin thuốc thất bại.');
    }
  };

  const handleToggleActive = async (record: Medicine) => {
    try {
      await updateMutation.mutateAsync({
        id: record.id,
        payload: { isActive: !record.isActive },
      });
      message.success(
        record.isActive
          ? `Đã ngừng kinh doanh thuốc ${record.name}`
          : `Đã kích hoạt lại thuốc ${record.name}`,
      );
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Cập nhật trạng thái thuốc thất bại.');
    }
  };

  const handleRemoteSearchMedicine = async (keyword: string) => {
    setSearchingMedicines(true);
    try {
      const res = await getMedicines({ q: keyword.trim() || undefined, limit: 30 });
      setMedicineOptions(
        res.data.map((m) => ({
          value: m.id,
          label: `${m.code} - ${m.name} (${m.unit}) | Tồn: ${m.availableStock}`,
        })),
      );
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Không tìm được danh sách thuốc.');
    } finally {
      setSearchingMedicines(false);
    }
  };

  const handleImportSubmit = async (values: ImportFormValues) => {
    try {
      const payload = {
        supplier: values.supplier?.trim() || undefined,
        items: values.items.map((item) => ({
          medicineId: item.medicineId,
          batchNo: item.batchNo.trim(),
          expiryDate: item.expiryDate.format('YYYY-MM-DD'),
          quantity: item.quantity,
          importPrice: item.importPrice,
        })),
      };
      const res = await importMutation.mutateAsync(payload);
      const mergedCount = res.items.filter((i) => i.mergedWithExisting).length;
      const summaryMsg = `Nhập kho thành công ${res.importedCount} dòng lô thuốc${
        mergedCount > 0 ? ` (${mergedCount} dòng cộng dồn vào lô sẵn có)` : ''
      }.`;
      setLastImportMessage(summaryMsg);
      message.success(summaryMsg);
      importForm.resetFields();
      importForm.setFieldsValue({ items: [{}] });
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Nhập kho thất bại.');
    }
  };

  const medicineColumns: ColumnsType<Medicine> = [
    {
      title: 'Mã thuốc',
      dataIndex: 'code',
      key: 'code',
      width: 110,
      render: (code: string) => <Typography.Text strong>{code}</Typography.Text>,
    },
    {
      title: 'Tên thuốc & Hoạt chất',
      key: 'name',
      render: (_, row) => (
        <div>
          <Typography.Text strong>{row.name}</Typography.Text>
          {row.activeIngredient ? (
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {row.activeIngredient}
                {row.manufacturer ? ` · ${row.manufacturer}` : ''}
              </Typography.Text>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Nhóm',
      dataIndex: 'category',
      key: 'category',
      width: 150,
      render: (cat: string | null) => cat ?? '—',
    },
    {
      title: 'ĐVT',
      dataIndex: 'unit',
      key: 'unit',
      width: 80,
    },
    {
      title: 'Giá bán',
      dataIndex: 'price',
      key: 'price',
      align: 'right',
      width: 110,
      render: (price: number) => <MoneyText value={price} />,
    },
    {
      title: 'Tồn khả dụng',
      key: 'availableStock',
      align: 'right',
      width: 130,
      render: (_, row) => {
        const isLow = row.minStock > 0 && row.availableStock < row.minStock;
        return (
          <Tag color={isLow ? 'red' : row.availableStock === 0 ? 'default' : 'green'}>
            {row.availableStock} {row.unit}
          </Tag>
        );
      },
    },
    {
      title: 'BHYT',
      dataIndex: 'insuranceCovered',
      key: 'insuranceCovered',
      width: 90,
      render: (covered: boolean) => (covered ? <Tag color="blue">Có</Tag> : <Tag>Không</Tag>),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 115,
      render: (active: boolean) =>
        active ? <Tag color="green">Đang dùng</Tag> : <Tag color="default">Ngừng KD</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 145,
      render: (_, row) => (
        <Space size="small">
          <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenEdit(row)}>
            Sửa
          </Button>
          <Button
            size="small"
            danger={row.isActive}
            icon={row.isActive ? <StopOutlined /> : <CheckCircleOutlined />}
            onClick={() => void handleToggleActive(row)}
          />
        </Space>
      ),
    },
  ];

  const expiredColumns: ColumnsType<BatchAlertItem> = [
    { title: 'Mã', dataIndex: 'medicineCode', key: 'medicineCode', width: 100 },
    { title: 'Tên thuốc', dataIndex: 'medicineName', key: 'medicineName' },
    { title: 'Số lô', dataIndex: 'batchNo', key: 'batchNo', width: 140 },
    {
      title: 'Hạn dùng',
      dataIndex: 'expiryDate',
      key: 'expiryDate',
      width: 130,
      render: (d: string) => formatDate(d),
    },
    {
      title: 'Quá hạn',
      dataIndex: 'daysRemaining',
      key: 'daysRemaining',
      width: 120,
      render: (days: number) => <Tag color="red">{Math.abs(days)} ngày</Tag>,
    },
    {
      title: 'Tồn còn lại',
      key: 'quantityRemaining',
      align: 'right',
      width: 120,
      render: (_, row) => `${row.quantityRemaining} ${row.unit}`,
    },
  ];

  const nearExpiryColumns: ColumnsType<BatchAlertItem> = [
    { title: 'Mã', dataIndex: 'medicineCode', key: 'medicineCode', width: 100 },
    { title: 'Tên thuốc', dataIndex: 'medicineName', key: 'medicineName' },
    { title: 'Số lô', dataIndex: 'batchNo', key: 'batchNo', width: 140 },
    {
      title: 'Hạn dùng',
      dataIndex: 'expiryDate',
      key: 'expiryDate',
      width: 130,
      render: (d: string) => formatDate(d),
    },
    {
      title: 'Còn lại',
      dataIndex: 'daysRemaining',
      key: 'daysRemaining',
      width: 120,
      render: (days: number) => (
        <Tag color={days === 0 ? 'red' : 'orange'}>
          {days === 0 ? 'Hết hạn hôm nay' : `${days} ngày`}
        </Tag>
      ),
    },
    {
      title: 'Tồn còn lại',
      key: 'quantityRemaining',
      align: 'right',
      width: 120,
      render: (_, row) => `${row.quantityRemaining} ${row.unit}`,
    },
  ];

  const lowStockColumns: ColumnsType<LowStockAlertItem> = [
    { title: 'Mã', dataIndex: 'medicineCode', key: 'medicineCode', width: 100 },
    { title: 'Tên thuốc', dataIndex: 'medicineName', key: 'medicineName' },
    {
      title: 'Tồn khả dụng',
      key: 'availableStock',
      align: 'right',
      width: 130,
      render: (_, row) => (
        <Tag color="red">
          {row.availableStock} {row.unit}
        </Tag>
      ),
    },
    {
      title: 'Mức tối thiểu',
      key: 'minStock',
      align: 'right',
      width: 130,
      render: (_, row) => `${row.minStock} ${row.unit}`,
    },
    {
      title: 'Thiếu hụt',
      key: 'deficit',
      align: 'right',
      width: 120,
      render: (_, row) => (
        <Typography.Text type="danger" strong>
          -{row.deficit} {row.unit}
        </Typography.Text>
      ),
    },
  ];

  const totalAlerts = alertsData?.summary.totalAlerts ?? 0;

  return (
    <div>
      <PageHeader
        title="Kho thuốc & Danh mục"
        description="Quản lý danh mục thuốc, nhập kho theo lô và theo dõi cảnh báo tồn kho (TV5)"
      />

      <Tabs
        defaultActiveKey="catalog"
        items={[
          {
            key: 'catalog',
            label: (
              <Space>
                <MedicineBoxOutlined />
                <span>Danh mục thuốc</span>
              </Space>
            ),
            children: (
              <Card>
                {medicinesError ? (
                  <Alert
                    type="error"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message={
                      medicinesErrObj instanceof ApiError
                        ? medicinesErrObj.message
                        : 'Không tải được danh mục thuốc.'
                    }
                  />
                ) : null}

                <Space
                  wrap
                  style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}
                >
                  <Space wrap>
                    <Input.Search
                      allowClear
                      placeholder="Tìm theo tên, mã hoặc hoạt chất..."
                      style={{ width: 280 }}
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                    />
                    <Select
                      allowClear
                      placeholder="Lọc theo nhóm thuốc"
                      style={{ width: 200 }}
                      value={categoryFilter}
                      onChange={(val) => {
                        setCategoryFilter(val);
                        setPage(1);
                      }}
                      options={(categories ?? []).map((c) => ({ label: c, value: c }))}
                    />
                    <Checkbox
                      checked={includeInactive}
                      onChange={(e) => {
                        setIncludeInactive(e.target.checked);
                        setPage(1);
                      }}
                    >
                      Hiển thị thuốc ngừng KD
                    </Checkbox>
                  </Space>

                  <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>
                    Thêm thuốc
                  </Button>
                </Space>

                <Table<Medicine>
                  rowKey="id"
                  loading={medicinesLoading}
                  columns={medicineColumns}
                  dataSource={medicinesData?.data ?? []}
                  locale={{ emptyText: <Empty description="Không tìm thấy thuốc phù hợp" /> }}
                  expandable={{
                    expandedRowRender: (record) => <MedicineBatchesPanel medicineId={record.id} />,
                  }}
                  pagination={{
                    current: page,
                    pageSize: limit,
                    total: medicinesData?.meta.total ?? 0,
                    showSizeChanger: true,
                    onChange: (nextPage, nextLimit) => {
                      setPage(nextPage);
                      setLimit(nextLimit);
                    },
                  }}
                />
              </Card>
            ),
          },
          {
            key: 'import',
            label: (
              <Space>
                <ImportOutlined />
                <span>Nhập kho theo lô</span>
              </Space>
            ),
            children: (
              <Card>
                {lastImportMessage ? (
                  <Alert
                    type="success"
                    showIcon
                    closable
                    onClose={() => setLastImportMessage(null)}
                    message={lastImportMessage}
                    style={{ marginBottom: 16 }}
                  />
                ) : null}

                <Form<ImportFormValues>
                  form={importForm}
                  layout="vertical"
                  initialValues={{ items: [{}] }}
                  onFinish={(values) => void handleImportSubmit(values)}
                >
                  <Form.Item label="Nhà cung cấp" name="supplier" style={{ maxWidth: 420 }}>
                    <Input placeholder="Ví dụ: Công ty Dược Hậu Giang" />
                  </Form.Item>

                  <Form.List name="items">
                    {(fields, { add, remove }) => (
                      <div>
                        {fields.map(({ key, name, ...restField }, idx) => (
                          <Card
                            key={key}
                            size="small"
                            title={`Dòng nhập #${idx + 1}`}
                            style={{ marginBottom: 12, background: '#fafafa' }}
                            extra={
                              fields.length > 1 ? (
                                <Button
                                  type="text"
                                  danger
                                  icon={<DeleteOutlined />}
                                  onClick={() => remove(name)}
                                >
                                  Xóa
                                </Button>
                              ) : null
                            }
                          >
                            <Row gutter={12}>
                              <Col xs={24} md={8}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'medicineId']}
                                  label="Thuốc"
                                  rules={[{ required: true, message: 'Vui lòng chọn thuốc' }]}
                                >
                                  <Select
                                    showSearch
                                    filterOption={false}
                                    loading={searchingMedicines}
                                    placeholder="Gõ tên hoặc mã thuốc..."
                                    onSearch={(val) => void handleRemoteSearchMedicine(val)}
                                    options={medicineOptions}
                                  />
                                </Form.Item>
                              </Col>
                              <Col xs={24} sm={12} md={4}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'batchNo']}
                                  label="Số lô"
                                  rules={[{ required: true, message: 'Nhập số lô' }]}
                                >
                                  <Input placeholder="VD: LOT-2026-01" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} sm={12} md={4}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'expiryDate']}
                                  label="Hạn dùng"
                                  rules={[{ required: true, message: 'Chọn hạn dùng' }]}
                                >
                                  <DatePicker
                                    style={{ width: '100%' }}
                                    format="DD/MM/YYYY"
                                    disabledDate={(current) =>
                                      Boolean(current && current <= dayjs().endOf('day'))
                                    }
                                  />
                                </Form.Item>
                              </Col>
                              <Col xs={12} md={4}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'quantity']}
                                  label="Số lượng"
                                  rules={[{ required: true, message: 'Nhập số lượng' }]}
                                >
                                  <InputNumber
                                    min={1}
                                    style={{ width: '100%' }}
                                    placeholder="100"
                                  />
                                </Form.Item>
                              </Col>
                              <Col xs={12} md={4}>
                                <Form.Item
                                  {...restField}
                                  name={[name, 'importPrice']}
                                  label="Giá nhập (₫)"
                                  rules={[{ required: true, message: 'Nhập giá' }]}
                                >
                                  <InputNumber
                                    min={0}
                                    step={500}
                                    style={{ width: '100%' }}
                                    formatter={(val) =>
                                      val ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''
                                    }
                                    placeholder="1000"
                                  />
                                </Form.Item>
                              </Col>
                            </Row>
                          </Card>
                        ))}

                        <Space style={{ marginTop: 8 }}>
                          <Button type="dashed" icon={<PlusOutlined />} onClick={() => add()}>
                            Thêm dòng thuốc
                          </Button>
                          <Button
                            type="primary"
                            htmlType="submit"
                            loading={importMutation.isPending}
                          >
                            Xác nhận nhập kho
                          </Button>
                        </Space>
                      </div>
                    )}
                  </Form.List>
                </Form>
              </Card>
            ),
          },
          {
            key: 'alerts',
            label: (
              <Space size="small">
                <AlertOutlined />
                <span>Cảnh báo kho</span>
                <Badge count={totalAlerts} overflowCount={99} />
              </Space>
            ),
            children: (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {alertsError ? (
                  <Alert
                    type="error"
                    showIcon
                    message={
                      alertsErrObj instanceof ApiError
                        ? alertsErrObj.message
                        : 'Không tải được dữ liệu cảnh báo kho.'
                    }
                  />
                ) : null}

                <Row gutter={[16, 16]}>
                  <Col xs={24} md={8}>
                    <Card loading={alertsLoading}>
                      <Statistic
                        title="Lô đã hết hạn còn tồn"
                        value={alertsData?.summary.expiredCount ?? 0}
                        valueStyle={{ color: '#cf1322' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} md={8}>
                    <Card loading={alertsLoading}>
                      <Statistic
                        title="Lô cận date (< 90 ngày)"
                        value={alertsData?.summary.nearExpiryCount ?? 0}
                        valueStyle={{ color: '#d46b08' }}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} md={8}>
                    <Card loading={alertsLoading}>
                      <Statistic
                        title="Thuốc dưới mức tồn tối thiểu"
                        value={alertsData?.summary.lowStockCount ?? 0}
                        valueStyle={{ color: '#0958d9' }}
                      />
                    </Card>
                  </Col>
                </Row>

                <Card title="1. Lô thuốc đã hết hạn nhưng còn tồn">
                  <Table<BatchAlertItem>
                    rowKey="batchId"
                    size="small"
                    loading={alertsLoading}
                    columns={expiredColumns}
                    dataSource={alertsData?.expired ?? []}
                    locale={{ emptyText: <Empty description="Không có lô hết hạn còn tồn" /> }}
                  />
                </Card>

                <Card title="2. Lô thuốc cận date (dưới 90 ngày)">
                  <Table<BatchAlertItem>
                    rowKey="batchId"
                    size="small"
                    loading={alertsLoading}
                    columns={nearExpiryColumns}
                    dataSource={alertsData?.nearExpiry ?? []}
                    locale={{ emptyText: <Empty description="Không có lô cận date" /> }}
                  />
                </Card>

                <Card title="3. Thuốc tồn khả dụng dưới mức tối thiểu">
                  <Table<LowStockAlertItem>
                    rowKey="medicineId"
                    size="small"
                    loading={alertsLoading}
                    columns={lowStockColumns}
                    dataSource={alertsData?.lowStock ?? []}
                    locale={{
                      emptyText: <Empty description="Không có thuốc thiếu tồn tối thiểu" />,
                    }}
                  />
                </Card>
              </Space>
            ),
          },
        ]}
      />

      <Drawer
        title={editingMedicine ? `Cập nhật thuốc: ${editingMedicine.name}` : 'Thêm thuốc mới'}
        open={drawerOpen}
        width={520}
        onClose={() => setDrawerOpen(false)}
        destroyOnClose
      >
        <Form<MedicineFormValues>
          form={medicineForm}
          layout="vertical"
          onFinish={(values) => void handleMedicineSubmit(values)}
        >
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item
                name="code"
                label="Mã thuốc"
                rules={[{ required: true, message: 'Nhập mã thuốc' }]}
              >
                <Input placeholder="PARA500" />
              </Form.Item>
            </Col>
            <Col span={14}>
              <Form.Item
                name="unit"
                label="Đơn vị nhỏ nhất (BR-10)"
                rules={[{ required: true, message: 'Nhập đơn vị tính' }]}
              >
                <Input placeholder="viên / ống / ml / gói" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="name"
            label="Tên thuốc"
            rules={[{ required: true, message: 'Nhập tên thuốc' }]}
          >
            <Input placeholder="Paracetamol 500mg" />
          </Form.Item>

          <Form.Item name="activeIngredient" label="Hoạt chất">
            <Input placeholder="Paracetamol" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                name="price"
                label="Giá bán (₫)"
                rules={[{ required: true, message: 'Nhập giá bán' }]}
              >
                <InputNumber
                  min={0}
                  step={500}
                  style={{ width: '100%' }}
                  placeholder={formatCurrency(1500)}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="minStock" label="Mức tồn tối thiểu">
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="category" label="Nhóm thuốc">
                <Input placeholder="Giảm đau - Hạ sốt" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="manufacturer" label="Nhà sản xuất">
                <Input placeholder="DHG Pharma" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="insuranceCovered" label="BHYT chi trả" valuePropName="checked">
                <Switch checkedChildren="Có" unCheckedChildren="Không" />
              </Form.Item>
            </Col>
            {editingMedicine ? (
              <Col span={12}>
                <Form.Item name="isActive" label="Trạng thái kinh doanh" valuePropName="checked">
                  <Switch checkedChildren="Đang dùng" unCheckedChildren="Ngừng KD" />
                </Form.Item>
              </Col>
            ) : null}
          </Row>

          <Space style={{ width: '100%', justifyContent: 'flex-end', marginTop: 12 }}>
            <Button onClick={() => setDrawerOpen(false)}>Hủy</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editingMedicine ? 'Lưu thay đổi' : 'Tạo thuốc'}
            </Button>
          </Space>
        </Form>
      </Drawer>
    </div>
  );
}
