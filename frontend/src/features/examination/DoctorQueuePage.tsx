import {
  ClockCircleOutlined,
  MedicineBoxOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App as AntdApp,
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import type { AppointmentItem } from '@/shared/api/appointments.api';
import { ApiError } from '@/shared/api/client';
import { AppointmentSource, AppointmentStatus } from '@/shared/types/enums';
import { useDoctorQueueQuery, useStartExaminationMutation } from './useExamination';

function getTodayDateString(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

export function DoctorQueuePage() {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString);
  const [startingAppointmentId, setStartingAppointmentId] = useState<string | null>(null);

  const {
    data: appointments = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useDoctorQueueQuery(selectedDate);

  const startExamMutation = useStartExaminationMutation();

  const sortedAppointments = useMemo(() => {
    return [...appointments].sort((a, b) => {
      const qa = a.queueNumber ?? Number.MAX_SAFE_INTEGER;
      const qb = b.queueNumber ?? Number.MAX_SAFE_INTEGER;
      if (qa !== qb) return qa - qb;
      return (a.startTime ?? '').localeCompare(b.startTime ?? '');
    });
  }, [appointments]);

  const checkedInCount = useMemo(
    () => sortedAppointments.filter((a) => a.status === AppointmentStatus.CheckedIn).length,
    [sortedAppointments],
  );

  const inProgressCount = useMemo(
    () => sortedAppointments.filter((a) => a.status === AppointmentStatus.InProgress).length,
    [sortedAppointments],
  );

  const handleStartOrContinue = async (appointment: AppointmentItem) => {
    setStartingAppointmentId(appointment.id);
    try {
      const record = await startExamMutation.mutateAsync(appointment.id);
      navigate(`/doctor/examination/${record.id}`);
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Không thể mở phiếu khám.');
    } finally {
      setStartingAppointmentId(null);
    }
  };

  const columns: ColumnsType<AppointmentItem> = [
    {
      title: 'STT',
      dataIndex: 'queueNumber',
      key: 'queueNumber',
      width: 80,
      align: 'center',
      render: (num: number | null) =>
        num ? (
          <Tag color="blue" style={{ fontSize: 14, fontWeight: 600, padding: '2px 10px' }}>
            #{num}
          </Tag>
        ) : (
          '—'
        ),
    },
    {
      title: 'Bệnh nhân',
      key: 'patient',
      render: (_, row) => {
        const name = row.patientInfo?.name ?? row.patient?.fullName ?? 'Không rõ tên';
        const code = row.patientInfo?.code ?? row.patient?.code ?? '';
        const age = row.patientInfo?.age;
        const allergies = row.patientInfo?.allergies;
        return (
          <Space direction="vertical" size={2}>
            <Space size={8} wrap>
              <Typography.Text strong>{name}</Typography.Text>
              {code ? <Typography.Text code>{code}</Typography.Text> : null}
              {age !== null && age !== undefined ? (
                <Typography.Text type="secondary">{age} tuổi</Typography.Text>
              ) : null}
            </Space>
            {allergies ? (
              <Tag color="red" icon={<WarningOutlined />}>
                Dị ứng: {allergies}
              </Tag>
            ) : null}
          </Space>
        );
      },
    },
    {
      title: 'Khung giờ / Nguồn',
      key: 'slot',
      width: 170,
      render: (_, row) => (
        <Space direction="vertical" size={2}>
          <Typography.Text>
            {row.startTime ? row.startTime.slice(0, 5) : 'Khám vãng lai'}
            {row.endTime ? ` – ${row.endTime.slice(0, 5)}` : ''}
          </Typography.Text>
          <Tag color={row.source === AppointmentSource.WalkIn ? 'orange' : 'geekblue'}>
            {row.source === AppointmentSource.WalkIn ? 'Vãng lai' : 'Đặt lịch'}
          </Tag>
        </Space>
      ),
    },
    {
      title: 'Lý do khám',
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string | null) => reason || '—',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 165,
      align: 'right',
      render: (_, row) => {
        const isContinuing = row.status === AppointmentStatus.InProgress;
        const busy = startingAppointmentId === row.id;
        return (
          <Button
            type={isContinuing ? 'default' : 'primary'}
            icon={isContinuing ? <MedicineBoxOutlined /> : <PlayCircleOutlined />}
            loading={busy}
            disabled={startingAppointmentId !== null && !busy}
            onClick={() => void handleStartOrContinue(row)}
          >
            {isContinuing ? 'Tiếp tục' : 'Bắt đầu khám'}
          </Button>
        );
      },
    },
  ];

  const handleDateChange = (value: Dayjs | null) => {
    setSelectedDate(value ? value.format('YYYY-MM-DD') : getTodayDateString());
  };

  return (
    <div>
      <PageHeader
        title="Danh sách chờ khám"
        description="Hàng chờ bệnh nhân đã check-in và đang khám của bạn, tự động cập nhật mỗi 10 giây"
        extra={
          <Space wrap>
            <Badge status="processing" text="Tự tải lại mỗi 10 giây" />
            <DatePicker
              value={dayjs(selectedDate)}
              format="DD/MM/YYYY"
              allowClear={false}
              onChange={handleDateChange}
            />
            <Button icon={<ReloadOutlined />} loading={isFetching} onClick={() => void refetch()}>
              Làm mới
            </Button>
          </Space>
        }
      />

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Tổng trong hàng chờ"
              value={sortedAppointments.length}
              prefix={<ClockCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Đang chờ khám (Checked-in)"
              value={checkedInCount}
              valueStyle={{ color: '#08979c' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Đang khám (In-progress)"
              value={inProgressCount}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        {isError ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message={
              error instanceof ApiError
                ? error.message
                : 'Không tải được danh sách chờ khám. Vui lòng thử lại.'
            }
          />
        ) : null}

        <Table<AppointmentItem>
          rowKey="id"
          loading={isLoading}
          columns={columns}
          dataSource={sortedAppointments}
          pagination={false}
          locale={{
            emptyText: (
              <Empty description="Chưa có bệnh nhân nào đang chờ khám hoặc đang khám trong ngày này" />
            ),
          }}
        />
      </Card>
    </div>
  );
}

export default DoctorQueuePage;
