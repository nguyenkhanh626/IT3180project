import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App as AntdApp, Button, Card, Input, Select, Space, Table, Tabs, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import PageHeader from '@/components/PageHeader';
import { ApiError } from '@/shared/api/client';
import { fetchUsers, updateUser } from '@/shared/api/users.api';
import { ROLE_LABELS } from '@/shared/constants/navigation';
import { Role } from '@/shared/types/enums';
import type { AdminUser } from '@/shared/types/models';
import { formatDateTime } from '@/shared/utils/format';
import { DoctorScheduleTab } from '../doctors/DoctorScheduleTab';
import ResetPasswordModal from './ResetPasswordModal';
import UserFormModal from './UserFormModal';

const USERS_QUERY_KEY = 'admin-users';

const ROLE_COLORS: Record<Role, string> = {
  [Role.Admin]: 'magenta',
  [Role.Receptionist]: 'blue',
  [Role.Doctor]: 'green',
  [Role.Pharmacist]: 'purple',
  [Role.Patient]: 'default',
};

const ROLE_FILTER_OPTIONS = [
  Role.Admin,
  Role.Receptionist,
  Role.Doctor,
  Role.Pharmacist,
  Role.Patient,
].map((value) => ({ value, label: ROLE_LABELS[value] }));

/** Quản trị người dùng (TV1-06): danh sách, tạo mới, sửa, khoá/mở khoá, đặt lại mật khẩu. */
export default function AdminPage() {
  const { message, modal } = AntdApp.useApp();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [role, setRole] = useState<Role | undefined>(undefined);
  const [keyword, setKeyword] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [resetUser, setResetUser] = useState<AdminUser | null>(null);

  const { data, isFetching } = useQuery({
    queryKey: [USERS_QUERY_KEY, page, limit, role, keyword],
    queryFn: () => fetchUsers({ page, limit, role, keyword: keyword || undefined }),
  });

  const toggleMutation = useMutation({
    mutationFn: (payload: { id: string; isActive: boolean }) =>
      updateUser(payload.id, { isActive: payload.isActive }),
    onSuccess: (updated) => {
      message.success(updated.isActive ? 'Đã mở khoá tài khoản.' : 'Đã khoá tài khoản.');
      void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] });
    },
    onError: (error) => {
      message.error(error instanceof ApiError ? error.message : 'Không thể cập nhật tài khoản.');
    },
  });

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] });
  };

  const openCreate = (): void => {
    setEditingUser(null);
    setFormOpen(true);
  };

  const openEdit = (user: AdminUser): void => {
    setEditingUser(user);
    setFormOpen(true);
  };

  const confirmToggle = (user: AdminUser): void => {
    modal.confirm({
      title: user.isActive ? 'Khoá tài khoản' : 'Mở khoá tài khoản',
      content: user.isActive
        ? `Tài khoản "${user.username}" sẽ không thể đăng nhập cho tới khi được mở khoá.`
        : `Tài khoản "${user.username}" sẽ có thể đăng nhập trở lại.`,
      okText: user.isActive ? 'Khoá' : 'Mở khoá',
      okButtonProps: { danger: user.isActive },
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await toggleMutation.mutateAsync({ id: user.id, isActive: !user.isActive });
        } catch {
          // Loi da duoc hien thi trong onError cua mutation.
        }
      },
    });
  };

  const columns: ColumnsType<AdminUser> = [
    { title: 'Tên đăng nhập', dataIndex: 'username', key: 'username', width: 150 },
    { title: 'Họ và tên', dataIndex: 'fullName', key: 'fullName', width: 180 },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      width: 120,
      render: (value: Role) => <Tag color={ROLE_COLORS[value]}>{ROLE_LABELS[value]}</Tag>,
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      render: (value: string | null) => value ?? '-',
    },
    {
      title: 'Điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 130,
      render: (value: string | null) => value ?? '-',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 130,
      render: (value: boolean) =>
        value ? <Tag color="green">Hoạt động</Tag> : <Tag color="red">Đã khoá</Tag>,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 230,
      render: (_, record) => (
        <Space size="small">
          <Button size="small" onClick={() => openEdit(record)}>
            Sửa
          </Button>
          <Button size="small" danger={record.isActive} onClick={() => confirmToggle(record)}>
            {record.isActive ? 'Khoá' : 'Mở khoá'}
          </Button>
          <Button size="small" onClick={() => setResetUser(record)}>
            Mật khẩu
          </Button>
        </Space>
      ),
    },
  ];

  const usersTabContent = (
    <Card>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder="Tìm theo tên đăng nhập, họ tên, email"
          style={{ width: 320 }}
          value={keywordInput}
          onChange={(event) => {
            const value = event.target.value;
            setKeywordInput(value);
            if (!value) {
              setPage(1);
              setKeyword('');
            }
          }}
          onSearch={(value) => {
            setPage(1);
            setKeyword(value.trim());
          }}
        />
        <Select<Role>
          allowClear
          placeholder="Lọc theo vai trò"
          style={{ width: 180 }}
          options={ROLE_FILTER_OPTIONS}
          value={role}
          onChange={(value) => {
            setPage(1);
            setRole(value);
          }}
        />
        <Button icon={<ReloadOutlined />} onClick={refresh}>
          Làm mới
        </Button>
      </Space>

      <Table<AdminUser>
        rowKey="id"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isFetching}
        scroll={{ x: 1100 }}
        pagination={{
          current: data?.page ?? page,
          pageSize: data?.limit ?? limit,
          total: data?.total ?? 0,
          showSizeChanger: true,
          showTotal: (total) => `Tổng ${total} tài khoản`,
          onChange: (nextPage, nextLimit) => {
            setPage(nextPage);
            setLimit(nextLimit);
          },
        }}
      />
    </Card>
  );

  return (
    <div>
      <PageHeader
        title="Quản trị hệ thống"
        description="Quản lý tài khoản người dùng và lịch làm việc theo tuần của bác sĩ."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm tài khoản
          </Button>
        }
      />

      <Tabs
        defaultActiveKey="users"
        items={[
          {
            key: 'users',
            label: 'Người dùng',
            children: usersTabContent,
          },
          {
            key: 'doctor-schedules',
            label: 'Lịch làm việc',
            children: <DoctorScheduleTab />,
          },
        ]}
      />

      <UserFormModal
        open={formOpen}
        user={editingUser}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          refresh();
        }}
      />

      <ResetPasswordModal
        open={resetUser !== null}
        user={resetUser}
        onClose={() => setResetUser(null)}
        onDone={() => setResetUser(null)}
      />
    </div>
  );
}
