import { App as AntdApp, Form, Input, Modal, Switch } from 'antd';
import { useEffect, useState } from 'react';
import { ApiError } from '@/shared/api/client';
import { createSpecialty, updateSpecialty } from '@/shared/api/catalog.api';
import type { Specialty } from '@/shared/types/models';

interface SpecialtyFormValues {
  name: string;
  description?: string;
  isActive: boolean;
}

interface SpecialtyFormModalProps {
  open: boolean;
  specialty: Specialty | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Modal tạo mới / cập nhật chuyên khoa (TV1-07). */
export default function SpecialtyFormModal({
  open,
  specialty,
  onClose,
  onSaved,
}: SpecialtyFormModalProps) {
  const [form] = Form.useForm<SpecialtyFormValues>();
  const { message } = AntdApp.useApp();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = specialty !== null;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (specialty) {
      form.setFieldsValue({
        name: specialty.name,
        description: specialty.description ?? undefined,
        isActive: specialty.isActive,
      });
      return;
    }
    form.resetFields();
    form.setFieldsValue({ isActive: true });
  }, [open, specialty, form]);

  const handleSubmit = async (): Promise<void> => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: values.name.trim(),
        description: values.description?.trim() ?? '',
        isActive: values.isActive,
      };

      if (specialty) {
        await updateSpecialty(specialty.id, payload);
        message.success('Đã cập nhật chuyên khoa.');
      } else {
        await createSpecialty(payload);
        message.success('Đã tạo chuyên khoa.');
      }
      onSaved();
    } catch (error) {
      const text = error instanceof ApiError ? error.message : 'Không thể lưu chuyên khoa.';
      message.error(text);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={isEdit ? 'Cập nhật chuyên khoa' : 'Tạo chuyên khoa'}
      okText={isEdit ? 'Lưu thay đổi' : 'Tạo chuyên khoa'}
      cancelText="Huỷ"
      confirmLoading={submitting}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="name"
          label="Tên chuyên khoa"
          rules={[{ required: true, message: 'Vui lòng nhập tên chuyên khoa' }]}
        >
          <Input placeholder="Nội tổng quát" maxLength={150} />
        </Form.Item>

        <Form.Item name="description" label="Mô tả">
          <Input.TextArea
            rows={3}
            maxLength={2000}
            placeholder="Mô tả ngắn về phạm vi khám của chuyên khoa"
          />
        </Form.Item>

        <Form.Item
          name="isActive"
          label="Đang hoạt động"
          valuePropName="checked"
          extra="Tắt để ẩn chuyên khoa khỏi danh sách đặt lịch (không xoá dữ liệu)."
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
