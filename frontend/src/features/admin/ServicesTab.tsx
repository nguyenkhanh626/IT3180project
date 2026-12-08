import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntdApp, Button, Select, Space, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import MoneyText from '@/components/MoneyText';
import { ApiError } from '@/shared/api/client';
import { fetchServices, fetchSpecialties, updateService } from '@/shared/api/catalog.api';
import { SERVICE_TYPE_LABELS } from '@/shared/constants';
import { ServiceType } from '@/shared/types/enums';
import type { Service } from '@/shared/types/models';
import ServiceFormModal from './ServiceFormModal';

const SERVICES_QUERY_KEY = 'admin-services';
const SPECIALTY_OPTIONS_QUERY_KEY = 'admin-specialty-options';

const SERVICE_TYPE_COLORS: Record<ServiceType, string> = {
  [ServiceType.Consultation]: 'blue',
  [ServiceType.Lab]: 'geekblue',
  [ServiceType.Imaging]: 'purple',
};

const SERVICE_TYPE_OPTIONS = [ServiceType.Consultation, ServiceType.Lab, ServiceType.Imaging].map(
  (value) => ({ value, label: SERVICE_TYPE_LABELS[value] }),
);

/** Tab Dịch vụ (TV1-07): bảng giá theo chuyên khoa, loại, giá và BHYT chi trả. */
export default function ServicesTab() {
  const { message, modal } = AntdApp.useApp();
  const queryClient = useQueryClient();

  const [specialtyId, setSpecialtyId] = useState<string | undefined>(undefined);
  const [type, setType] = useState<ServiceType | undefined>(undefined);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);

  const specialtiesQuery = useQuery({
    queryKey: [SPECIALTY_OPTIONS_QUERY_KEY],
    queryFn: () => fetchSpecialties(),
  });

  const { data, isFetching } = useQuery({
    queryKey: [SERVICES_QUERY_KEY, specialtyId, type],
    queryFn: () => fetchServices({ specialtyId, type }),
  });

  const specialties = specialtiesQuery.data ?? [];

  const toggleMutation = useMutation({
    mutationFn: (payload: { id: string; isActive: boolean }) =>
      updateService(payload.id, { isActive: payload.isActive }),
    onSuccess: (updated) => {
      message.success(updated.isActive ? 'Đã kích hoạt dịch vụ.' : 'Đã vô hiệu hoá dịch vụ.');
      void queryClient.invalidateQueries({ queryKey: [SERVICES_QUERY_KEY] });
    },
    onError: (error) => {
      message.error(error instanceof ApiError ? error.message : 'Không thể cập nhật dịch vụ.');
    },
  });

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: [SERVICES_QUERY_KEY] });
  };

  const openCreate = (): void => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (service: Service): void => {
    setEditing(service);
    setFormOpen(true);
  };

  const confirmToggle = (service: Service): void => {
    modal.confirm({
      title: service.isActive ? 'Vô hiệu hoá dịch vụ' : 'Kích hoạt dịch vụ',
      content: service.isActive
        ? `Dịch vụ "${service.name}" sẽ bị ẩn khỏi bảng giá (dữ liệu vẫn giữ nguyên).`
        : `Dịch vụ "${service.name}" sẽ hiển thị trở lại trong bảng giá.`,
      okText: service.isActive ? 'Vô hiệu hoá' : 'Kích hoạt',
      okButtonProps: { danger: service.isActive },
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await toggleMutation.mutateAsync({ id: service.id, isActive: !service.isActive });
        } catch {
          // Lỗi đã được hiển thị trong onError của mutation.
        }
      },
    });
  };

  const columns: ColumnsType<Service> = [
    { title: 'Mã', dataIndex: 'code', key: 'code', width: 140 },
    { title: 'Tên dịch vụ', dataIndex: 'name', key: 'name', width: 240 },
    {
      title: 'Loại',
      dataIndex: 'type',
      key: 'type',
      width: 170,
      render: (value: ServiceType) => (
        <Tag color={SERVICE_TYPE_COLORS[value]}>{SERVICE_TYPE_LABELS[value]}</Tag>
      ),
    },
    {
      title: 'Chuyên khoa',
      dataIndex: 'specialtyName',
      key: 'specialtyName',
      width: 180,
      render: (value: string | null) => value ?? '-',
    },
    {
      title: 'Giá',
      dataIndex: 'price',
      key: 'price',
      width: 140,
      align: 'right',
      render: (value: number) => <MoneyText value={value} />,
    },
    {
      title: 'BHYT',
      dataIndex: 'insuranceCovered',
      key: 'insuranceCovered',
      width: 100,
      render: (value: boolean) => (value ? <Tag color="green">Có</Tag> : <Tag>Không</Tag>),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 130,
      render: (value: boolean) =>
        value ? <Tag color="green">Hoạt động</Tag> : <Tag color="red">Đã ẩn</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button size="small" onClick={() => openEdit(record)}>
            Sửa
          </Button>
          <Button size="small" danger={record.isActive} onClick={() => confirmToggle(record)}>
            {record.isActive ? 'Vô hiệu hoá' : 'Kích hoạt'}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <Space wrap>
          <Select<string>
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Lọc theo chuyên khoa"
            style={{ width: 240 }}
            options={specialties.map((item) => ({ value: item.id, label: item.name }))}
            value={specialtyId}
            onChange={(value) => setSpecialtyId(value)}
          />
          <Select<ServiceType>
            allowClear
            placeholder="Lọc theo loại dịch vụ"
            style={{ width: 200 }}
            options={SERVICE_TYPE_OPTIONS}
            value={type}
            onChange={(value) => setType(value)}
          />
          <Button icon={<ReloadOutlined />} onClick={refresh}>
            Làm mới
          </Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Thêm dịch vụ
        </Button>
      </div>

      <Table<Service>
        rowKey="id"
        columns={columns}
        dataSource={data ?? []}
        loading={isFetching}
        scroll={{ x: 1300 }}
        pagination={{ pageSize: 10, showTotal: (total) => `Tổng ${total} dịch vụ` }}
      />

      <ServiceFormModal
        open={formOpen}
        service={editing}
        specialties={specialties}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          refresh();
        }}
      />
    </div>
  );
}
