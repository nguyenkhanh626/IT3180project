import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { App as AntdApp, Button, Card, Form, Input, Typography } from 'antd';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import { ApiError } from '@/shared/api/client';
import { APP_NAME } from '@/shared/constants';
import { defaultPathForRole } from '@/shared/constants/navigation';
import type { LoginPayload } from '@/shared/types/models';

const { Paragraph, Title } = Typography;

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { message } = AntdApp.useApp();
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={defaultPathForRole(user.role)} replace />;
  }

  const handleFinish = async (values: LoginPayload): Promise<void> => {
    setSubmitting(true);
    try {
      const profile = await login(values);
      message.success(`Xin chào ${profile.fullName}`);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? defaultPathForRole(profile.role), { replace: true });
    } catch (error) {
      const text = error instanceof ApiError ? error.message : 'Đăng nhập thất bại.';
      message.error(text);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f0f2f5',
        padding: 16,
      }}
    >
      <Card style={{ width: 380 }}>
        <Title level={3} style={{ textAlign: 'center', marginBottom: 4 }}>
          {APP_NAME}
        </Title>
        <Paragraph type="secondary" style={{ textAlign: 'center' }}>
          Đăng nhập hệ thống
        </Paragraph>
        <Form<LoginPayload>
          layout="vertical"
          requiredMark={false}
          onFinish={handleFinish}
          initialValues={{ username: 'admin', password: 'Demo@123' }}
        >
          <Form.Item
            name="username"
            label="Tên đăng nhập"
            rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập' }]}
          >
            <Input prefix={<UserOutlined />} autoComplete="username" placeholder="admin" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              autoComplete="current-password"
              placeholder="Demo@123"
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Đăng nhập
          </Button>
        </Form>
        <Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 8, fontSize: 12 }}>
          Tài khoản demo: admin / letan1 / bs01 / duoc1 / bn01 — mật khẩu Demo@123
        </Paragraph>
        <div style={{ textAlign: 'center', fontSize: 13 }}>
          Chưa có tài khoản bệnh nhân? <Link to="/register">Đăng ký ngay</Link>
        </div>
      </Card>
    </div>
  );
}
