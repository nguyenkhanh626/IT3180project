import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  Row,
  Select,
  Typography,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import { ApiError } from '@/shared/api/client';
import { Gender } from '@/shared/types/enums';
import { useRegisterPatientMutation } from './usePatients';

interface RegisterFormValues {
  username: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  dob: Dayjs;
  gender: Gender;
  idCard: string;
  phone: string;
}

export function RegisterPage() {
  const [form] = Form.useForm<RegisterFormValues>();
  const [serverError, setServerError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { login } = useAuth();
  const { message } = AntdApp.useApp();
  const registerMutation = useRegisterPatientMutation();

  const handleFinish = async (values: RegisterFormValues) => {
    setServerError(null);
    const username = values.username.trim();
    try {
      const result = await registerMutation.mutateAsync({
        username,
        password: values.password,
        fullName: values.fullName.trim(),
        dob: values.dob.format('YYYY-MM-DD'),
        gender: values.gender,
        idCard: values.idCard.trim(),
        phone: values.phone.trim(),
      });

      await login({ username, password: values.password });

      message.success(
        result.linkedExisting
          ? 'Đăng ký thành công và đã liên kết với hồ sơ khám bệnh có sẵn!'
          : 'Đăng ký tài khoản bệnh nhân thành công!',
      );
      navigate('/booking', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'USERNAME_TAKEN') {
          form.setFields([{ name: 'username', errors: [err.message] }]);
        } else if (err.code === 'PATIENT_DOB_MISMATCH' || err.code === 'PATIENT_ALREADY_LINKED') {
          form.setFields([{ name: 'idCard', errors: [err.message] }]);
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Đăng ký thất bại, vui lòng thử lại.');
      }
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: '#f5f7fa',
      }}
    >
      <Card style={{ width: '100%', maxWidth: 540 }} styles={{ body: { padding: '24px 20px' } }}>
        <Typography.Title level={3} style={{ marginTop: 0, marginBottom: 4 }}>
          Đăng ký tài khoản bệnh nhân
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 20 }}>
          Nếu bạn đã từng khám tại phòng khám, hệ thống sẽ tự động liên kết với hồ sơ qua CCCD và
          ngày sinh.
        </Typography.Paragraph>

        {serverError && (
          <Alert type="error" showIcon message={serverError} style={{ marginBottom: 16 }} />
        )}

        <Form
          form={form}
          layout="vertical"
          onFinish={(vals) => void handleFinish(vals)}
          requiredMark="optional"
          initialValues={{ gender: Gender.Male }}
        >
          <Form.Item
            label="Tên đăng nhập"
            name="username"
            rules={[
              { required: true, message: 'Vui lòng nhập tên đăng nhập' },
              { min: 3, message: 'Tên đăng nhập tối thiểu 3 ký tự' },
              {
                pattern: /^[a-zA-Z0-9._-]+$/,
                message: 'Chỉ dùng chữ cái, số và các ký tự . _ -',
              },
            ]}
          >
            <Input placeholder="Ví dụ: nguyenvanan" autoComplete="username" />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Mật khẩu"
                name="password"
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu' },
                  { min: 8, message: 'Mật khẩu tối thiểu 8 ký tự' },
                ]}
              >
                <Input.Password placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Nhập lại mật khẩu"
                name="confirmPassword"
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Vui lòng xác nhận mật khẩu' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Mật khẩu xác nhận không khớp'));
                    },
                  }),
                ]}
              >
                <Input.Password placeholder="Nhập lại mật khẩu" autoComplete="new-password" />
              </Form.Item>
            </Col>
          </Row>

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
                  placeholder="Chọn ngày sinh"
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
                  { required: true, message: 'Vui lòng nhập số điện thoại' },
                  {
                    pattern: /^\d{10}$/,
                    message: 'Số điện thoại phải gồm đúng 10 chữ số',
                  },
                ]}
              >
                <Input maxLength={10} placeholder="10 chữ số" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item style={{ marginBottom: 12 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              size="large"
              loading={registerMutation.isPending}
            >
              Đăng ký & Đặt lịch khám
            </Button>
          </Form.Item>

          <div style={{ textAlign: 'center' }}>
            <Typography.Text type="secondary">
              Đã có tài khoản? <Link to="/login">Đăng nhập ngay</Link>
            </Typography.Text>
          </div>
        </Form>
      </Card>
    </div>
  );
}

export default RegisterPage;
