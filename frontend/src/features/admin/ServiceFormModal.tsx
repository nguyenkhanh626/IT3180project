import { App as AntdApp, Form, Input, InputNumber, Modal, Select, Switch } from 'antd';
import { useEffect, useState } from 'react';
import { ApiError } from '@/shared/api/client';
import { createService, updateService } from '@/shared/api/catalog.api';
import { SERVICE_TYPE_LABELS } from '@/shared/constants';
import { ServiceType } from '@/shared/types/enums';
import type { CreateServicePayload, Service, Specialty } from '@/shared/types/models';

const SERVICE_TYPE_OPTIONS = [ServiceType.Consultation, ServiceType.Lab, ServiceType.Imaging].map(
  (value) => ({ value, label: SERVICE_TYPE_LABELS[value] }),
);

interface ServiceFormValues {
  code: string;
  name: string;
  type: ServiceType;
  specialtyId: string;
  price: number;
  insuranceCovered: boolean;
  isActive: boolean;
}

interface ServiceFormModalProps {
  open: boolean;
  service: Service | null;
  specialties: Specialty[];
  onClose: () => void;
  onSaved: () => void;
}

/** Modal tạo mới / cập nhật dịch vụ và giá (TV1-07). */
export default function ServiceFormModal({
  open,
  service,
  specialties,
  onClose,
  onSaved,
}: ServiceFormModalProps) {
  const [form] = Form.useForm<ServiceFormValues>();
  const { message } = AntdApp.useApp();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = service !== null;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (service) {
      form.setFieldsValue({
        code: service.code,
        name: service.name,
        type: service.type,
        specialtyId: service.specialtyId,
        price: service.price,
        insuranceCovered: service.insuranceCovered,
        isActive: service.isActive,
      });
      return;
    }
    form.resetFields();
    form.setFieldsValue({ insuranceCovered: false, isActive: true });
  }, [open, service, form]);

  const handleSubmit = async (): Promise<void> => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreateServicePayload = {
        code: values.code.trim(),
        name: values.name.trim(),
        type: values.type,
        specialtyId: values.specialtyId,
        price: values.price,
        insuranceCovered: values.insuranceCovered,
        isActive: values.isActive,
      };

      if (service) {
        await updateService(service.id, payload);
        message.success('Đã cập nhật dịch vụ.');
      } else {
        await createService(payload);
        message.success('Đã tạo dịch vụ.');
      }
      onSaved();
    } catch (error) {
      const text = error instanceof ApiError ? error.message : 'Không thể lưu dịch vụ.';
      message.error(text);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={isEdit ? 'Cập nhật dịch vụ' : 'Tạo dịch vụ'}
      okText={isEdit ? 'Lưu thay đổi' : 'Tạo dịch vụ'}
      cancelText="Huỷ"
      confirmLoading={submitting}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="code"
          label="Mã dịch vụ"
          rules={[{ required: true, message: 'Vui lòng nhập mã dịch vụ' }]}
        >
          <Input placeholder="NOI-KHAM" maxLength={30} />
        </Form.Item>

        <Form.Item
          name="name"
          label="Tên dịch vụ"
          rules={[{ required: true, message: 'Vui lòng nhập tên dịch vụ' }]}
        >
          <Input placeholder="Khám nội tổng quát" maxLength={200} />
        </Form.Item>

        <Form.Item
          name="type"
          label="Loại dịch vụ"
          rules={[{ required: true, message: 'Vui lòng chọn loại dịch vụ' }]}
          extra="Mỗi chuyên khoa chỉ được có 1 dịch vụ loại Khám bệnh (giá khám)."
        >
          <Select options={SERVICE_TYPE_OPTIONS} placeholder="Chọn loại dịch vụ" />
        </Form.Item>

        <Form.Item
          name="specialtyId"
          label="Chuyên khoa"
          rules={[{ required: true, message: 'Vui lòng chọn chuyên khoa' }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Chọn chuyên khoa"
            options={specialties.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Form.Item>

        <Form.Item
          name="price"
          label="Đơn giá (VND)"
          rules={[{ required: true, message: 'Vui lòng nhập đơn giá' }]}
        >
          <InputNumber<number>
            min={0}
            step={1000}
            style={{ width: '100%' }}
            placeholder="150000"
          />
        </Form.Item>

        <Form.Item
          name="insuranceCovered"
          label="BHYT chi trả"
          valuePropName="checked"
          extra="Bật nếu dịch vụ thuộc danh mục được bảo hiểm y tế thanh toán."
        >
          <Switch />
        </Form.Item>

        <Form.Item
          name="isActive"
          label="Đang hoạt động"
          valuePropName="checked"
          extra="Tắt để ẩn dịch vụ khỏi bảng giá (không xoá dữ liệu)."
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
