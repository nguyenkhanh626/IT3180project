import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import {
  App as AntdApp,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Drawer,
  Empty,
  Form,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import PageHeader from '@/components/PageHeader';
import { ApiError } from '@/shared/api/client';
import { BloodType, Gender } from '@/shared/types/enums';
import type { Patient } from '@/shared/types/models';
import {
  useCreatePatientMutation,
  usePatientsQuery,
  useUpdatePatientMutation,
} from './usePatients';

interface PatientDrawerFormValues {
  fullName: string;
  dob: Dayjs;
  gender: Gender;
  idCard: string;
  phone: string;
  address?: string;
  bloodType?: BloodType;
  allergyNote?: string;
  insuranceCode?: string;
  insuranceRate: number;
  insuranceExpiry?: Dayjs | null;
}

const BLOOD_TYPES = Object.values(BloodType);
const INSURANCE_RATES = [
  { value: 0, label: '0% (Không hưởng / Không có thẻ)' },
  { value: 80, label: '80%' },
  { value: 95, label: '95%' },
  { value: 100, label: '100%' },
];

export function PatientsPage() {
  const { message } = AntdApp.useApp();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [form] = Form.useForm<PatientDrawerFormValues>();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching } = usePatientsQuery({
    q: debouncedQ || undefined,
    page,
    limit,
  });

  const createMutation = useCreatePatientMutation();
  const updateMutation = useUpdatePatientMutation();

  const openCreateDrawer = () => {
    setEditingPatient(null);
    form.resetFields();
    form.setFieldsValue({
      gender: Gender.Male,
      insuranceRate: 0,
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (patient: Patient) => {
    setEditingPatient(patient);
    form.setFieldsValue({
      fullName: patient.fullName,
      dob: patient.dob ? dayjs(patient.dob, 'YYYY-MM-DD') : undefined,
      gender: patient.gender,
      idCard: patient.idCard ?? '',
      phone: patient.phone ?? '',
      address: patient.address ?? undefined,
      bloodType: (patient.bloodType as BloodType | null) ?? undefined,
      allergyNote: patient.allergyNote ?? undefined,
      insuranceCode: patient.insuranceCode ?? undefined,
      insuranceRate: patient.insuranceRate ?? 0,
      insuranceExpiry: patient.insuranceExpiry
        ? dayjs(patient.insuranceExpiry, 'YYYY-MM-DD')
        : null,
    });
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingPatient(null);
    form.resetFields();
  };

  const handleSubmit = async (values: PatientDrawerFormValues) => {
    const payload = {
      fullName: values.fullName.trim(),
      dob: values.dob.format('YYYY-MM-DD'),
      gender: values.gender,
      idCard: values.idCard.trim(),
      phone: values.phone.trim(),
      address: values.address?.trim() || undefined,
      bloodType: values.bloodType || undefined,
      allergyNote: values.allergyNote?.trim() || undefined,
      insuranceCode: values.insuranceCode?.trim() || undefined,
      insuranceRate: values.insuranceRate ?? 0,
      insuranceExpiry: values.insuranceExpiry
        ? values.insuranceExpiry.format('YYYY-MM-DD')
        : undefined,
    };

    try {
      if (editingPatient) {
        await updateMutation.mutateAsync({
          id: editingPatient.id,
          payload,
        });
        message.success(`Đã cập nhật hồ sơ ${editingPatient.patientCode}`);
      } else {
        const created = await createMutation.mutateAsync(payload);
        message.success(`Đã tạo hồ sơ ${created.patientCode}`);
      }
      closeDrawer();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'DUPLICATE_ID_CARD' || err.status === 409) {
          form.setFields([{ name: 'idCard', errors: [err.message] }]);
        } else {
          message.error(err.message);
        }
      } else {
        message.error('Lưu hồ sơ bệnh nhân thất bại.');
      }
    }
  };

  const todayStr = dayjs().format('YYYY-MM-DD');

  const columns: ColumnsType<Patient> = [
    {
      title: 'Mã BN',
      dataIndex: 'patientCode',
      key: 'patientCode',
      width: 165,
      render: (code: string) => <Typography.Text code>{code}</Typography.Text>,
    },
    {
      title: 'Họ và tên',
      dataIndex: 'fullName',
      key: 'fullName',
      render: (name: string, record) => (
        <Space size={6} wrap>
          <Typography.Text strong>{name}</Typography.Text>
          {record.allergyNote && <Tag color="red">Dị ứng</Tag>}
        </Space>
      ),
    },
    {
      title: 'Ngày sinh',
      dataIndex: 'dob',
      key: 'dob',
      width: 115,
      render: (dob: string | null) => (dob ? dayjs(dob, 'YYYY-MM-DD').format('DD/MM/YYYY') : '—'),
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      width: 120,
      render: (phone: string | null) => phone ?? '—',
    },
    {
      title: 'CCCD',
      dataIndex: 'idCard',
      key: 'idCard',
      width: 135,
      render: (idCard: string | null) => idCard ?? '—',
    },
    {
      title: 'BHYT',
      key: 'insurance',
      width: 190,
      render: (_, record) => {
        if (!record.insuranceCode || record.insuranceRate === 0) {
          return <Tag>Không BHYT</Tag>;
        }
        const isExpired = Boolean(record.insuranceExpiry) && record.insuranceExpiry! < todayStr;
        return (
          <Space size={4} wrap>
            <Tag color={isExpired ? 'default' : 'blue'}>{record.insuranceRate}%</Tag>
            {isExpired && <Tag color="orange">Hết hạn</Tag>}
          </Space>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 95,
      render: (_, record) => (
        <Button size="small" icon={<EditOutlined />} onClick={() => openEditDrawer(record)}>
          Sửa
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Hồ sơ bệnh nhân"
        description="Tra cứu, tạo mới và cập nhật thông tin hành chính, dị ứng và thẻ BHYT"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateDrawer}>
            Thêm bệnh nhân
          </Button>
        }
      />

      <Card>
        <div style={{ marginBottom: 16, maxWidth: 460 }}>
          <Input.Search
            allowClear
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onSearch={(val) => {
              setDebouncedQ(val.trim());
              setPage(1);
            }}
            placeholder="Tìm theo tên (có/không dấu), SĐT, CCCD, mã BN..."
          />
        </div>

        <Table<Patient>
          rowKey="id"
          columns={columns}
          dataSource={data?.data ?? []}
          loading={isLoading || isFetching}
          scroll={{ x: 860 }}
          locale={{
            emptyText: <Empty description="Không có hồ sơ bệnh nhân nào phù hợp" />,
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total: data?.meta.total ?? 0,
            showSizeChanger: true,
            showTotal: (total) => `Tổng ${total} bệnh nhân`,
            onChange: (nextPage, nextSize) => {
              setPage(nextPage);
              setLimit(nextSize);
            },
          }}
        />
      </Card>

      <Drawer
        title={
          editingPatient
            ? `Cập nhật hồ sơ · ${editingPatient.patientCode}`
            : 'Thêm hồ sơ bệnh nhân mới'
        }
        width={560}
        open={drawerOpen}
        onClose={closeDrawer}
        destroyOnClose
        extra={
          <Space>
            <Button onClick={closeDrawer}>Hủy</Button>
            <Button
              type="primary"
              loading={createMutation.isPending || updateMutation.isPending}
              onClick={() => form.submit()}
            >
              {editingPatient ? 'Lưu thay đổi' : 'Tạo hồ sơ'}
            </Button>
          </Space>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(vals) => void handleSubmit(vals)}
          requiredMark="optional"
        >
          <Divider orientation="left" style={{ marginTop: 0 }}>
            Thông tin hành chính
          </Divider>

          <Form.Item
            label="Họ và tên"
            name="fullName"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input placeholder="Nguyễn Văn An" />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Ngày sinh"
                name="dob"
                rules={[{ required: true, message: 'Vui lòng chọn ngày sinh' }]}
              >
                <DatePicker
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  disabledDate={(current) =>
                    Boolean(current && current.isAfter(dayjs().endOf('day')))
                  }
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Giới tính"
                name="gender"
                rules={[{ required: true, message: 'Vui lòng chọn giới tính' }]}
              >
                <Select
                  options={[
                    { value: Gender.Male, label: 'Nam' },
                    { value: Gender.Female, label: 'Nữ' },
                    { value: Gender.Other, label: 'Khác' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Số CCCD"
                name="idCard"
                rules={[
                  { required: true, message: 'Vui lòng nhập số CCCD' },
                  { pattern: /^\d{12}$/, message: 'CCCD phải gồm đúng 12 chữ số' },
                ]}
              >
                <Input maxLength={12} placeholder="12 chữ số" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Số điện thoại"
                name="phone"
                rules={[
                  { required: true, message: 'Vui lòng nhập SĐT' },
                  {
                    pattern: /^\d{10}$/,
                    message: 'SĐT phải gồm đúng 10 chữ số',
                  },
                ]}
              >
                <Input maxLength={10} placeholder="10 chữ số" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Địa chỉ" name="address">
            <Input placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành" />
          </Form.Item>

          <Divider orientation="left">Thông tin y tế & Dị ứng</Divider>

          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item label="Nhóm máu" name="bloodType">
                <Select
                  allowClear
                  placeholder="Chọn"
                  options={BLOOD_TYPES.map((bt) => ({ value: bt, label: bt }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={16}>
              <Form.Item label="Ghi chú dị ứng" name="allergyNote">
                <Input.TextArea rows={2} placeholder="Thuốc, thực phẩm hoặc dị nguyên (nếu có)" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">Thẻ Bảo hiểm y tế (BHYT)</Divider>

          <Form.Item label="Mã thẻ BHYT" name="insuranceCode">
            <Input maxLength={30} placeholder="Ví dụ: DN4010123456789" />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item label="Mức hưởng BHYT" name="insuranceRate">
                <Select options={INSURANCE_RATES} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Ngày hết hạn thẻ" name="insuranceExpiry">
                <DatePicker
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  placeholder="Chọn ngày hết hạn"
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Drawer>
    </div>
  );
}

export default PatientsPage;
