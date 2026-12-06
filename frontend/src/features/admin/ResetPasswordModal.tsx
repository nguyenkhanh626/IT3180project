import { App as AntdApp, Form, Input, Modal } from 'antd';
import { useEffect, useState } from 'react';
import { ApiError } from '@/shared/api/client';
import { resetUserPassword } from '@/shared/api/users.api';
import type { AdminUser } from '@/shared/types/models';

interface ResetPasswordValues {
  password: string;
  confirmPassword: string;
}

interface ResetPasswordModalProps {
  open: boolean;
  user: AdminUser | null;
  onClose: () => void;
  onDone: () => void;
}

/** Modal đặt lại mật khẩu tài khoản (admin không cần mật khẩu cũ) - TV1-06. */
export default function ResetPasswordModal({
  open,
  user,
  onClose,
  onDone,
}: ResetPasswordModalProps) {
  const [form] = Form.useForm<ResetPasswordValues>();
  const { message } = AntdApp.useApp();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleSubmit = async (): Promise<void> => {
    if (!user) {
      return;
    }
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }

    setSubmitting(true);
    try {
      await resetUserPassword(user.id, { password: values.password });
      message.success('Đã đặt lại mật khẩu.');
      onDone();
    } catch (error) {
      const text = error instanceof ApiError ? error.message : 'Không thể đặt lại mật khẩu.';
      message.error(text);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={user ? `Đặt lại mật khẩu: ${user.username}` : 'Đặt lại mật khẩu'}
      okText="Đặt lại"
      cancelText="Huỷ"
      confirmLoading={submitting}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="password"
          label="Mật khẩu mới"
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu mới' },
            { min: 8, message: 'Mật khẩu tối thiểu 8 ký tự' },
          ]}
        >
          <Input.Password placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="Nhập lại mật khẩu"
          dependencies={['password']}
          rules={[
            { required: true, message: 'Vui lòng nhập lại mật khẩu' },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || getFieldValue('password') === value
                  ? Promise.resolve()
                  : Promise.reject(new Error('Mật khẩu nhập lại không khớp')),
            }),
          ]}
        >
          <Input.Password placeholder="Nhập lại mật khẩu" autoComplete="new-password" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
