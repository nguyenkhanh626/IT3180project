import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  App as AntdApp,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import {
  type AppointmentItem,
  cancelAppointment,
  checkInAppointment,
  confirmAppointment,
  createWalkInAppointment,
  fetchAppointments,
} from '@/shared/api/appointments.api';
import { type DoctorSummary, fetchDoctors } from '@/shared/api/doctors.api';
import { http } from '@/shared/api/http';

interface PatientOption {
  id: string;
  fullName?: string;
  code?: string;
  phone?: string;
}

interface WalkInFormValues {
  patientId: string;
  doctorId: string;
  reason?: string;
}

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

export function ReceptionQueuePage() {
  const { message } = AntdApp.useApp();
  const [walkInForm] = Form.useForm<WalkInFormValues>();

  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [walkInOpen, setWalkInOpen] = useState(false);
  const [submittingWalkIn, setSubmittingWalkIn] = useState(false);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAppointments(selectedDate.format('YYYY-MM-DD'));
      setAppointments(Array.isArray(data) ? data : []);
    } catch {
      message.error('Không tải được danh sách hàng chờ tiếp đón.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, message]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const openWalkInModal = async () => {
    setWalkInOpen(true);
    try {
      const [docList, patientRes] = await Promise.all([
        fetchDoctors(),
        http.get('/patients'),
      ]);
      setDoctors(docList);
      const rawPatients = patientRes.data?.data ?? patientRes.data?.items ?? patientRes.data ?? [];
      setPatients(Array.isArray(rawPatients) ? rawPatients : []);
    } catch {
      message.error('Không tải được danh sách bệnh nhân hoặc bác sĩ.');
    }
  };

  const handleConfirm = async (id: string) => {
    try {
      await confirmAppointment(id);
      message.success('Đã xác nhận lịch hẹn.');
      await loadQueue();
    } catch {
      message.error('Xác nhận lịch hẹn thất bại.');
    }
  };

  const handleCheckIn = async (id: string) => {
    try {
      const updated = await checkInAppointment(id);
      message.success(`Check-in thành công — STT: ${updated.queueNumber ?? ''}`);
      await loadQueue();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      message.error(apiMsg || 'Check-in thất bại.');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await cancelAppointment(id, 'Hủy tại quầy tiếp đón');
      message.success('Đã hủy lịch hẹn.');
      await loadQueue();
    } catch {
      message.error('Hủy lịch hẹn thất bại.');
    }
  };

  const handleCreateWalkIn = async (values: WalkInFormValues) => {
    setSubmittingWalkIn(true);
    try {
      const created = await createWalkInAppointment({
        patientId: values.patientId,
        doctorId: values.doctorId,
        appointmentDate: selectedDate.format('YYYY-MM-DD'),
        reason: values.reason,
      });
      message.success(`Đã tiếp đón vãng lai — STT: ${created.queueNumber ?? ''}`);
      walkInForm.resetFields();
      setWalkInOpen(false);
      await loadQueue();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      message.error(apiMsg || 'Tạo lượt khám vãng lai thất bại.');
    } finally {
      setSubmittingWalkIn(false);
    }
  };

  const columns: ColumnsType<AppointmentItem & { patient?: PatientOption }> = [
    {
      title: 'STT',
      dataIndex: 'queueNumber',
      key: 'queueNumber',
      width: 75,
      render: (num: number | null) => (num ? <Tag color="purple">#{num}</Tag> : '—'),
    },
    {
      title: 'Giờ hẹn',
      key: 'slot',
      render: (_, record) =>
        record.startTime ? (
          `${record.startTime.slice(0, 5)} - ${record.endTime?.slice(0, 5) ?? ''}`
        ) : (
          <Tag color="orange">Vãng lai</Tag>
        ),
    },
    {
      title: 'Bệnh nhân',
      key: 'patient',
      render: (_, record) =>
        record.patient?.fullName ?? record.patient?.code ?? record.patientId,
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
      render: (_, record) => (
        <Space>
          {record.status === 'pending' ? (
            <Button size="small" onClick={() => void handleConfirm(record.id)}>
              Xác nhận
            </Button>
          ) : null}
          {record.status === 'pending' || record.status === 'confirmed' ? (
            <Button type="primary" size="small" onClick={() => void handleCheckIn(record.id)}>
              Check-in
            </Button>
          ) : null}
          {record.status !== 'cancelled' && record.status !== 'completed' ? (
            <Popconfirm
              title="Hủy lịch hẹn này?"
              onConfirm={() => void handleCancel(record.id)}
            >
              <Button danger size="small">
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
        <Space>
          <DatePicker
            value={selectedDate}
            onChange={(val) => {
              if (val) setSelectedDate(val);
            }}
            format="YYYY-MM-DD"
            allowClear={false}
          />
          <Button icon={<ReloadOutlined />} onClick={() => void loadQueue()}>
            Làm mới
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => void openWalkInModal()}
          >
            Tiếp đón vãng lai
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={appointments}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title="Tiếp đón bệnh nhân vãng lai"
        open={walkInOpen}
        confirmLoading={submittingWalkIn}
        onCancel={() => {
          setWalkInOpen(false);
          walkInForm.resetFields();
        }}
        onOk={() => walkInForm.submit()}
        okText="Check-in & Cấp STT"
        cancelText="Đóng"
      >
        <Form form={walkInForm} layout="vertical" onFinish={handleCreateWalkIn}>
          <Form.Item
            name="patientId"
            label="Bệnh nhân"
            rules={[{ required: true, message: 'Vui lòng chọn bệnh nhân' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn hồ sơ bệnh nhân"
              options={patients.map((p) => ({
                value: p.id,
                label: `${p.fullName ?? p.id}${p.code ? ` (${p.code})` : ''}${p.phone ? ` - ${p.phone}` : ''}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="doctorId"
            label="Bác sĩ khám"
            rules={[{ required: true, message: 'Vui lòng chọn bác sĩ' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn bác sĩ"
              options={doctors.map((d) => ({
                value: d.id,
                label: `${d.user?.fullName ?? d.licenseNumber}${d.specialty?.name ? ` - ${d.specialty.name}` : ''}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="reason" label="Lý do khám">
            <Input.TextArea rows={2} placeholder="Ví dụ: Khám triệu chứng cấp tính..." />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}