import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntdApp, Button, Space, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { ApiError } from '@/shared/api/client';
import { fetchSpecialties, updateSpecialty } from '@/shared/api/catalog.api';
import type { Specialty } from '@/shared/types/models';
import { formatDateTime } from '@/shared/utils/format';
import SpecialtyFormModal from './SpecialtyFormModal';

const SPECIALTIES_QUERY_KEY = 'admin-specialties';

/** Tab Chuyên khoa (TV1-07): danh sách, tạo/sửa, bật-tắt; không xoá cứng (BR-17). */
export default function SpecialtiesTab() {
  const { message, modal } = AntdApp.useApp();
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Specialty | null>(null);

  const { data, isFetching } = useQuery({
    queryKey: [SPECIALTIES_QUERY_KEY],
    queryFn: () => fetchSpecialties(),
  });

  const toggleMutation = useMutation({
    mutationFn: (payload: { id: string; isActive: boolean }) =>
      updateSpecialty(payload.id, { isActive: payload.isActive }),
    onSuccess: (updated) => {
      message.success(
        updated.isActive ? 'Đã kích hoạt chuyên khoa.' : 'Đã vô hiệu hoá chuyên khoa.',
      );
      void queryClient.invalidateQueries({ queryKey: [SPECIALTIES_QUERY_KEY] });
    },
    onError: (error) => {
      message.error(error instanceof ApiError ? error.message : 'Không thể cập nhật chuyên khoa.');
    },
  });

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: [SPECIALTIES_QUERY_KEY] });
  };

  const openCreate = (): void => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (specialty: Specialty): void => {
    setEditing(specialty);
    setFormOpen(true);
  };

  const confirmToggle = (specialty: Specialty): void => {
    modal.confirm({
      title: specialty.isActive ? 'Vô hiệu hoá chuyên khoa' : 'Kích hoạt chuyên khoa',
      content: specialty.isActive
        ? `Chuyên khoa "${specialty.name}" sẽ bị ẩn khỏi danh sách đặt lịch.`
        : `Chuyên khoa "${specialty.name}" sẽ hiển thị trở lại trong danh sách đặt lịch.`,
      okText: specialty.isActive ? 'Vô hiệu hoá' : 'Kích hoạt',
      okButtonProps: { danger: specialty.isActive },
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await toggleMutation.mutateAsync({ id: specialty.id, isActive: !specialty.isActive });
        } catch {
          // Lỗi đã được hiển thị trong onError của mutation.
        }
      },
    });
  };

  const columns: ColumnsType<Specialty> = [
    { title: 'Tên chuyên khoa', dataIndex: 'name', key: 'name', width: 220 },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (value: string | null) => value ?? '-',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 140,
      render: (value: boolean) =>
        value ? <Tag color="green">Hoạt động</Tag> : <Tag color="red">Đã ẩn</Tag>,
    },
    {
      title: 'Cập nhật',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 150,
      render: (value: string) => formatDateTime(value),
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
        <Button icon={<ReloadOutlined />} onClick={refresh}>
          Làm mới
        </Button>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Thêm chuyên khoa
        </Button>
      </div>

      <Table<Specialty>
        rowKey="id"
        columns={columns}
        dataSource={data ?? []}
        loading={isFetching}
        scroll={{ x: 900 }}
        pagination={{ pageSize: 10, showTotal: (total) => `Tổng ${total} chuyên khoa` }}
      />

      <SpecialtyFormModal
        open={formOpen}
        specialty={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          refresh();
        }}
      />
    </div>
  );
}
