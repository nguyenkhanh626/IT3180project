import { App as AntdApp, Form, Input, Modal, Select } from 'antd';
import { useState } from 'react';
import { PatientPicker } from '@/features/patients';
import { createWalkInAppointment } from '@/shared/api/appointments.api';
import type { DoctorSummary } from '@/shared/api/doctors.api';

interface WalkInFormValues {
  patientId: string;
  doctorId: string;
  reason?: string;
}

interface WalkInModalProps {
  open: boolean;
  appointmentDate: string;
  doctors: DoctorSummary[];
  onClose: () => void;
  onSuccess: () => void;
}

export function WalkInModal({
  open,
  appointmentDate,
  doctors,
  onClose,
  onSuccess,
}: WalkInModalProps) {
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<WalkInFormValues>();
  const [submitting, setSubmitting] = useState(false);

  const handleFinish = async (values: WalkInFormValues) => {
    setSubmitting(true);
    try {
      const rawPatientId = values.patientId as unknown;
      const resolvedPatientId =
        typeof rawPatientId === 'string'
          ? rawPatientId
          : (rawPatientId as { id?: string } | null | undefined)?.id ?? '';

      const created = await createWalkInAppointment({
        patientId: resolvedPatientId,
        doctorId: values.doctorId,
        appointmentDate,
        reason: values.reason,
      });
      message.success(`Tiếp nhận vãng lai thành công — STT #${created.queueNumber ?? ''}`);
      form.resetFields();
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      message.error(apiMsg || 'Tiếp nhận vãng lai thất bại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Tiếp nhận bệnh nhân vãng lai"
      open={open}
      confirmLoading={submitting}
      destroyOnClose
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      onOk={() => form.submit()}
      okText="Check-in & Cấp STT"
      cancelText="Đóng"
    >
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        <Form.Item
          name="patientId"
          label="Bệnh nhân (tìm theo SĐT/CCCD/mã hoặc tạo mới)"
          rules={[{ required: true, message: 'Vui lòng chọn hoặc tạo hồ sơ bệnh nhân' }]}
        >
          <PatientPicker />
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
          <Input.TextArea rows={2} placeholder="Nhập triệu chứng hoặc lý do khám..." />
        </Form.Item>
      </Form>
    </Modal>
  );
}