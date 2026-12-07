import { ReloadOutlined } from '@ant-design/icons';
import {
  App as AntdApp,
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import {
  type AppointmentItem,
  cancelAppointment,
  confirmAppointment,
  fetchAppointments,
} from '@/shared/api/appointments.api';
import { Role } from '@/shared/types/enums';

const STATUS_COLOR: Record<string, string> = {
  pending: 'gold',
  confirmed: 'blue',
  checked_in: 'cyan',
  in_progress: 'processing',
  completed: 'green',
  cancelled: 'red',
  no_show: 'default',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  checked_in: 'Đã check-in',
  in_progress: 'Đang khám',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
  no_show: 'Vắng mặt',
};

export function MyAppointmentsPage() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [items, setItems] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterDate, setFilterDate] = useState<Dayjs | null>(null);

  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const canConfirm = user?.role === Role.Receptionist || user?.role === Role.Admin;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const dateStr = filterDate ? filterDate.format('YYYY-MM-DD') : undefined;
      const list = await fetchAppointments(dateStr);
      setItems(Array.isArray(list) ? list : []);
    } catch {
      message.error('Không tải được danh sách lịch hẹn.');
    } finally {
      setLoading(false);
    }
  }, [filterDate, message]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleConfirm = async (id: string) => {
    try {
      await confirmAppointment(id);
      message.success('Đã xác nhận lịch hẹn.');
      await loadData();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      message.error(apiMsg || 'Xác nhận lịch hẹn thất bại.');
    }
  };

  const handleCancelOk = async () => {
    if (!cancelTargetId) return;
    setSubmittingCancel(true);
    try {
      await cancelAppointment(cancelTargetId, cancelReason.trim() || undefined);
      message.success('Đã hủy lịch hẹn.');
      setCancelTargetId(null);
      setCancelReason('');
      await loadData();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      message.error(apiMsg || 'Hủy lịch hẹn thất bại.');
    } finally {
      setSubmittingCancel(false);
    }
  };

  const columns: ColumnsType<AppointmentItem> = [
    {
      title: 'Ngày khám',
      dataIndex: 'appointmentDate',
      key: 'appointmentDate',
    },
    {
      title: 'Khung giờ',
      key: 'timeRange',
      render: (_, record) =>
        record.startTime
          ? `${record.startTime.slice(0, 5)}${record.endTime ? ` - ${record.endTime.slice(0, 5)}` : ''}`
          : 'Vãng lai',
    },
    {
      title: 'Bác sĩ',
      key: 'doctor',
      render: (_, record) =>
        record.doctor?.user?.fullName ?? record.doctor?.user?.username ?? record.doctorId,
    },
    {
      title: 'Chuyên khoa',
      key: 'specialty',
      render: (_, record) => record.doctor?.specialty?.name ?? '—',
    },
    {
      title: 'Lý do khám',
      dataIndex: 'reason',
      key: 'reason',
      render: (val: string | null) => val || '—',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={STATUS_COLOR[status] ?? 'default'}>
          {STATUS_LABEL[status] ?? status}
        </Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_, record) => {
        const isTerminal =
          record.status === 'cancelled' || record.status === 'completed';
        return (
          <Space>
            {canConfirm && record.status === 'pending' ? (
              <Popconfirm
                title="Xác nhận lịch hẹn này?"
                onConfirm={() => void handleConfirm(record.id)}
              >
                <Button type="primary" size="small">
                  Xác nhận
                </Button>
              </Popconfirm>
            ) : null}
            {!isTerminal ? (
              <Button
                danger
                size="small"
                onClick={() => {
                  setCancelTargetId(record.id);
                  setCancelReason('');
                }}
              >
                Hủy lịch
              </Button>
            ) : null}
          </Space>
        );
      },
    },
  ];

  return (
    <Card
      title="Danh sách lịch hẹn"
      extra={
        <Space>
          <DatePicker
            allowClear
            placeholder="Lọc theo ngày"
            value={filterDate}
            onChange={(val) => setFilterDate(val)}
            format="YYYY-MM-DD"
          />
          <Button icon={<ReloadOutlined />} onClick={() => void loadData()}>
            Làm mới
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={items}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title="Hủy lịch hẹn"
        open={cancelTargetId !== null}
        confirmLoading={submittingCancel}
        onCancel={() => {
          setCancelTargetId(null);
          setCancelReason('');
        }}
        onOk={() => void handleCancelOk()}
        okText="Xác nhận hủy"
        cancelText="Đóng"
        okButtonProps={{ danger: true }}
      >
        <Input.TextArea
          rows={3}
          placeholder="Nhập lý do hủy lịch (không bắt buộc)"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </Modal>
    </Card>
  );
}