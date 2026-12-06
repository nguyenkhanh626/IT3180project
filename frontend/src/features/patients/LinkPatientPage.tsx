import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Result,
  Select,
  Typography,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import PageHeader from '@/components/PageHeader';
import { ApiError } from '@/shared/api/client';
import { Gender } from '@/shared/types/enums';
import { useLinkPatientMutation } from './usePatients';

interface LinkPatientFormValues {
  idCard: string;
  dob: Dayjs;
  fullName?: string;
  gender?: Gender;
  phone?: string;
}

export function LinkPatientPage() {
  const { user } = useAuth();
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm<LinkPatientFormValues>();
  const [serverError, setServerError] = useState<string | null>(null);
  const linkMutation = useLinkPatientMutation();

  if (user?.patientId) {
    return (
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        <Result
          status="success"
          title="Tài khoản đã được liên kết hồ sơ bệnh nhân"
          subTitle="Bạn có thể đặt lịch khám hoặc xem lại lịch sử khám bệnh của mình."
          extra={[
            <Button key="history" type="primary" onClick={() => navigate('/my-history')}>
              Xem lịch sử khám
            </Button>,
            <Button key="booking" onClick={() => navigate('/booking')}>
              Đặt lịch khám
            </Button>,
          ]}
        />
      </div>
    );
  }

  const handleFinish = async (values: LinkPatientFormValues) => {
    setServerError(null);
    try {
      const result = await linkMutation.mutateAsync({
        idCard: values.idCard.trim(),
        dob: values.dob.format('YYYY-MM-DD'),
        fullName: values.fullName?.trim() || undefined,
        gender: values.gender,
        phone: values.phone?.trim() || undefined,
      });

      message.success(
        result.linkedExisting
          ? `Đã liên kết với hồ sơ ${result.patient.patientCode}!`
          : `Đã tạo và liên kết hồ sơ mới ${result.patient.patientCode}!`,
      );
      window.location.assign('/my-history');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'PATIENT_DOB_MISMATCH' || err.code === 'PATIENT_ALREADY_LINKED') {
          form.setFields([{ name: 'idCard', errors: [err.message] }]);
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Liên kết hồ sơ thất bại, vui lòng thử lại.');
      }
    }
  };

  return (
    <div style={{ maxWidth: 560, margin: '0 auto' }}>
      <PageHeader
        title="Liên kết hồ sơ bệnh nhân"
        description="Nhập số CCCD và ngày sinh để liên kết tài khoản với hồ sơ khám bệnh (BR-07)"
      />

      <Card>
        {serverError && (
          <Alert type="error" showIcon message={serverError} style={{ marginBottom: 16 }} />
        )}

        <Typography.Paragraph type="secondary">
          Nếu bạn đã từng khám tại phòng khám, hệ thống sẽ ghép vào hồ sơ sẵn có. Nếu chưa, hệ thống
          sẽ tạo hồ sơ mới cho bạn.
        </Typography.Paragraph>

        <Form
          form={form}
          layout="vertical"
          onFinish={(vals) => void handleFinish(vals)}
          initialValues={{
            fullName: user?.fullName,
            phone: user?.phone ?? undefined,
            gender: Gender.Other,
          }}
        >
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

          <Form.Item
            label="Ngày sinh"
            name="dob"
            rules={[{ required: true, message: 'Vui lòng chọn ngày sinh' }]}
          >
            <DatePicker
              style={{ width: '100%' }}
              format="DD/MM/YYYY"
              disabledDate={(current) => Boolean(current && current.isAfter(dayjs().endOf('day')))}
            />
          </Form.Item>

          <Form.Item label="Họ và tên (khi tạo mới)" name="fullName">
            <Input placeholder="Nguyễn Văn An" />
          </Form.Item>

          <Form.Item label="Giới tính (khi tạo mới)" name="gender">
            <Select
              options={[
                { value: Gender.Male, label: 'Nam' },
                { value: Gender.Female, label: 'Nữ' },
                { value: Gender.Other, label: 'Khác' },
              ]}
            />
          </Form.Item>

          <Form.Item
            label="Số điện thoại (khi tạo mới)"
            name="phone"
            rules={[
              {
                pattern: /^\d{10}$/,
                message: 'Số điện thoại phải gồm đúng 10 chữ số',
              },
            ]}
          >
            <Input maxLength={10} placeholder="10 chữ số" />
          </Form.Item>

          <Button type="primary" htmlType="submit" block loading={linkMutation.isPending}>
            Liên kết hồ sơ
          </Button>
        </Form>
      </Card>
    </div>
  );
}

export default LinkPatientPage;
