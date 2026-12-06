import { App as AntdApp, Form, Input, Modal, Select } from 'antd';
import { useEffect, useState } from 'react';
import { ApiError } from '@/shared/api/client';
import { createUser, updateUser } from '@/shared/api/users.api';
import { ROLE_LABELS } from '@/shared/constants/navigation';
import { Role } from '@/shared/types/enums';
import type { AdminUser, CreateUserPayload } from '@/shared/types/models';

const STAFF_ROLES: Role[] = [Role.Admin, Role.Receptionist, Role.Doctor, Role.Pharmacist];

const STAFF_ROLE_OPTIONS = STAFF_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));

const ALL_ROLE_OPTIONS = [
  Role.Admin,
  Role.Receptionist,
  Role.Doctor,
  Role.Pharmacist,
  Role.Patient,
].map((value) => ({ value, label: ROLE_LABELS[value] }));

interface UserFormValues {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: Role;
}

interface UserFormModalProps {
  open: boolean;
  user: AdminUser | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Modal tạo mới / cập nhật tài khoản nhân viên (TV1-06). */
export default function UserFormModal({ open, user, onClose, onSaved }: UserFormModalProps) {
  const [form] = Form.useForm<UserFormValues>();
  const { message } = AntdApp.useApp();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = user !== null;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (user) {
      form.setFieldsValue({
        username: user.username,
        fullName: user.fullName,
        email: user.email ?? undefined,
        phone: user.phone ?? undefined,
        role: user.role,
        password: '',
      });
      return;
    }
    form.resetFields();
    form.setFieldsValue({ role: Role.Receptionist });
  }, [open, user, form]);

  const handleSubmit = async (): Promise<void> => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }

    setSubmitting(true);
    try {
      const email = values.email?.trim() || null;
      const phone = values.phone?.trim() || null;

      if (user) {
        await updateUser(user.id, {
          fullName: values.fullName.trim(),
          email,
          phone,
          role: values.role,
        });
        message.success('Đã cập nhật tài khoản.');
      } else {
        const payload: CreateUserPayload = {
          username: values.username.trim(),
          password: values.password,
          fullName: values.fullName.trim(),
          email: email ?? undefined,
          phone: phone ?? undefined,
          role: values.role,
        };
        await createUser(payload);
        message.success('Đã tạo tài khoản.');
      }
      onSaved();
    } catch (error) {
      const text = error instanceof ApiError ? error.message : 'Không thể lưu tài khoản.';
      message.error(text);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={isEdit ? 'Cập nhật tài khoản' : 'Tạo tài khoản nhân viên'}
      okText={isEdit ? 'Lưu thay đổi' : 'Tạo tài khoản'}
      cancelText="Huỷ"
      confirmLoading={submitting}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="username"
          label="Tên đăng nhập"
          rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập' }]}
        >
          <Input placeholder="letan3" disabled={isEdit} autoComplete="off" />
        </Form.Item>

        {isEdit ? null : (
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu' },
              { min: 8, message: 'Mật khẩu tối thiểu 8 ký tự' },
            ]}
          >
            <Input.Password placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" />
          </Form.Item>
        )}

        <Form.Item
          name="fullName"
          label="Họ và tên"
          rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
        >
          <Input placeholder="Nguyễn Văn A" />
        </Form.Item>

        <Form.Item
          name="email"
          label="Email"
          rules={[{ type: 'email', message: 'Email không hợp lệ' }]}
        >
          <Input placeholder="nhanvien@hospital.local" autoComplete="off" />
        </Form.Item>

        <Form.Item name="phone" label="Số điện thoại">
          <Input placeholder="0900000000" autoComplete="off" />
        </Form.Item>

        <Form.Item
          name="role"
          label="Vai trò"
          rules={[{ required: true, message: 'Vui lòng chọn vai trò' }]}
        >
          <Select
            options={isEdit ? ALL_ROLE_OPTIONS : STAFF_ROLE_OPTIONS}
            placeholder="Chọn vai trò"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
