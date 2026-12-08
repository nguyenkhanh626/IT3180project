import { PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  App as AntdApp,
  Button,
  Card,
  DatePicker,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import {
  type AppointmentItem,
  cancelAppointment,
  checkInAppointment,
  confirmAppointment,
  fetchAppointments,
  noShowAppointment,
} from '@/shared/api/appointments.api';
import { fetchDoctors } from '@/shared/api/doctors.api';
import { WalkInModal } from './WalkInModal';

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

const SOURCE_LABEL: Record<string, { text: string; color: string }> = {
  online: { text: 'Đặt online', color: 'geekblue' },
  walk_in: { text: 'Vãng lai', color: 'orange' },
};

export function ReceptionQueuePage() {
  const { message } = AntdApp.useApp();
  const queryClient = useQueryClient();

  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);
  const [keyword, setKeyword] = useState('');
  const [walkInOpen, setWalkInOpen] = useState(false);

  const dateStr = selectedDate.format('YYYY-MM-DD');

  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => fetchDoctors(),
  });

  const {
    data: appointments = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['reception-appointments', dateStr, selectedDoctorId, selectedStatus],
    queryFn: () =>
      fetchAppointments({
        date: dateStr,
        doctorId: selectedDoctorId,
        status: selectedStatus,
      }),
    refetchInterval: 10_000,
  });

  const invalidateQueue = () =>
    queryClient.invalidateQueries({ queryKey: ['reception-appointments'] });

  const confirmMutation = useMutation({
    mutationFn: (id: string) => confirmAppointment(id),
    onSuccess: () => {
      message.success('Đã xác nhận lịch hẹn.');
      void invalidateQueue();
    },
    onError: () => {
      message.error('Xác nhận lịch hẹn thất bại.');
    },
  });

  const checkInMutation = useMutation({
    mutationFn: (id: string) => checkInAppointment(id),
    onSuccess: (updated) => {
      message.success(`Check-in thành công — STT #${updated.queueNumber ?? ''}`);
      void invalidateQueue();
    },
    onError: (err: unknown) => {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      message.error(apiMsg || 'Check-in thất bại.');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelAppointment(id, 'Hủy tại quầy tiếp đón'),
    onSuccess: () => {
      message.success('Đã hủy lịch hẹn.');
      void invalidateQueue();
    },
    onError: () => {
      message.error('Hủy lịch hẹn thất bại.');
    },
  });

  const filteredAppointments = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter((item) => {
      const phone = item.patient?.phone?.toLowerCase() ?? '';
      const cccd = (
        item.patient?.idCard ??
        item.patient?.cccd ??
        item.patient?.identityNumber ??
        ''
      ).toLowerCase();
      const name =
        item.patient?.fullName?.toLowerCase() ??
        item.patientInfo?.name?.toLowerCase() ??
        '';
      const code =
        item.patient?.code?.toLowerCase() ??
        item.patientInfo?.code?.toLowerCase() ??
        '';
      return (
        phone.includes(q) ||
        cccd.includes(q) ||
        name.includes(q) ||
        code.includes(q)
      );
    });
  }, [appointments, keyword]);

  const noShowMutation = useMutation({
  mutationFn: (id: string) => noShowAppointment(id),
  onSuccess: () => {
    message.success('Đã đánh dấu vắng mặt (no-show).');
    void invalidateQueue();
  },
  onError: (err: unknown) => {
    const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
      ?.message;
    message.error(apiMsg || 'Không thể đánh dấu no-show.');
  },
});

  const columns: ColumnsType<AppointmentItem> = [
    {
      title: 'Giờ',
      key: 'time',
      width: 120,
      render: (_, record) =>
        record.startTime
          ? `${record.startTime.slice(0, 5)}${record.endTime ? ` - ${record.endTime.slice(0, 5)}` : ''}`
          : '—',
    },
    {
      title: 'Số thứ tự',
      dataIndex: 'queueNumber',
      key: 'queueNumber',
      width: 100,
      render: (num: number | null) => (num ? <Tag color="purple">#{num}</Tag> : '—'),
    },
    {
      title: 'Bệnh nhân',
      key: 'patient',
      render: (_, record) => {
        const name =
          record.patient?.fullName ?? record.patientInfo?.name ?? record.patientId;
        const code = record.patient?.code ?? record.patientInfo?.code;
        const phone = record.patient?.phone;
        const cccd = record.patient?.idCard ?? record.patient?.cccd ?? record.patient?.identityNumber;
        return (
          <div>
            <div>
              <strong>{name}</strong> {code ? <Tag>{code}</Tag> : null}
            </div>
            {phone || cccd ? (
              <div style={{ fontSize: 12, color: '#666' }}>
                {phone ? `SĐT: ${phone}` : ''}
                {phone && cccd ? ' • ' : ''}
                {cccd ? `CCCD: ${cccd}` : ''}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      title: 'Bác sĩ',
      key: 'doctor',
      render: (_, record) => (
        <div>
          <div>
            {record.doctor?.user?.fullName ??
              record.doctor?.user?.username ??
              record.doctorId}
          </div>
          {record.doctor?.specialty?.name ? (
            <div style={{ fontSize: 12, color: '#666' }}>
              {record.doctor.specialty.name}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: string) => (
        <Tag color={STATUS_COLOR[status] ?? 'default'}>
          {STATUS_LABEL[status] ?? status}
        </Tag>
      ),
    },
    {
      title: 'Nguồn',
      dataIndex: 'source',
      key: 'source',
      width: 110,
      render: (source: string) => {
        const info = SOURCE_LABEL[source] ?? { text: source || '—', color: 'default' };
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          {record.status === 'pending' ? (
            <Button
              size="small"
              loading={confirmMutation.isPending}
              onClick={() => confirmMutation.mutate(record.id)}
            >
              Xác nhận
            </Button>
          ) : null}
          {record.status === 'pending' || record.status === 'confirmed' ? (
            <Button
              type="primary"
              size="small"
              loading={checkInMutation.isPending}
              onClick={() => checkInMutation.mutate(record.id)}
            >
              Check-in
            </Button>
          ) : null}
          {record.status === 'confirmed' ? (
            <Popconfirm
              title="Đánh dấu bệnh nhân vắng mặt (no-show)?"
              onConfirm={() => noShowMutation.mutate(record.id)}
            >
              <Button size="small" loading={noShowMutation.isPending}>
                No-show
              </Button>
            </Popconfirm>
          ) : null}
          {record.status !== 'cancelled' &&
          record.status !== 'completed' &&
          record.status !== 'no_show' ? (
            <Popconfirm
              title="Hủy lịch hẹn này?"
              onConfirm={() => cancelMutation.mutate(record.id)}
            >
              <Button danger size="small" loading={cancelMutation.isPending}>
                Hủy
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="Hàng chờ tiếp đón"
      extra={
        <Space wrap>
          <Input
            allowClear
            autoFocus
            prefix={<SearchOutlined />}
            placeholder="Tìm nhanh SĐT / CCCD / Tên BN..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 240 }}
          />
          <DatePicker
            value={selectedDate}
            onChange={(val) => {
              if (val) setSelectedDate(val);
            }}
            format="YYYY-MM-DD"
            allowClear={false}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Lọc theo bác sĩ"
            value={selectedDoctorId}
            onChange={(val) => setSelectedDoctorId(val)}
            style={{ width: 200 }}
            options={doctors.map((d) => ({
              value: d.id,
              label: d.user?.fullName ?? d.licenseNumber,
            }))}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            value={selectedStatus}
            onChange={(val) => setSelectedStatus(val)}
            style={{ width: 155 }}
            options={Object.entries(STATUS_LABEL).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Button
            icon={<ReloadOutlined />}
            loading={isFetching && !isLoading}
            onClick={() => void refetch()}
          >
            Làm mới
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setWalkInOpen(true)}
          >
            Tiếp nhận vãng lai
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        loading={isLoading}
        columns={columns}
        dataSource={filteredAppointments}
        pagination={{ pageSize: 10 }}
      />

      <WalkInModal
        open={walkInOpen}
        appointmentDate={dateStr}
        doctors={doctors}
        onClose={() => setWalkInOpen(false)}
        onSuccess={() => {
          void invalidateQueue();
        }}
      />
    </Card>
  );
}