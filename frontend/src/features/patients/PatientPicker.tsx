import { PlusOutlined } from '@ant-design/icons';
import {
  App as AntdApp,
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Typography,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '@/shared/api/client';
import { Gender } from '@/shared/types/enums';
import type { Patient } from '@/shared/types/models';
import { useCreatePatientMutation, usePatientsQuery } from './usePatients';

export interface PatientPickerProps {
  value?: Patient | null;
  onChange?: (patient: Patient | null) => void;
  placeholder?: string;
  disabled?: boolean;
}

interface QuickCreateFormValues {
  fullName: string;
  dob: Dayjs;
  gender: Gender;
  idCard: string;
  phone: string;
  allergyNote?: string;
}

export function PatientPicker({
  value = null,
  onChange,
  placeholder = 'Tìm theo tên, SĐT, CCCD hoặc mã BN...',
  disabled = false,
}: PatientPickerProps) {
  const { message } = AntdApp.useApp();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [selectedCache, setSelectedCache] = useState<Patient | null>(value);
  const [form] = Form.useForm<QuickCreateFormValues>();

  useEffect(() => {
    setSelectedCache(value ?? null);
  }, [value]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isFetching } = usePatientsQuery({
    q: debouncedQ || undefined,
    page: 1,
    limit: 15,
  });

  const createPatientMutation = useCreatePatientMutation();

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>();
    if (selectedCache) {
      map.set(selectedCache.id, selectedCache);
    }
    for (const item of data?.data ?? []) {
      map.set(item.id, item);
    }
    return map;
  }, [data?.data, selectedCache]);

  const options = useMemo(
    () =>
      Array.from(patientMap.values()).map((p) => ({
        value: p.id,
        label: `${p.fullName} (${p.patientCode}) · ${p.phone ?? '—'} · CCCD: ${p.idCard ?? '—'}`,
      })),
    [patientMap],
  );

  const handleSelectChange = (patientId?: string) => {
    if (!patientId) {
      setSelectedCache(null);
      onChange?.(null);
      return;
    }
    const found = patientMap.get(patientId) ?? null;
    setSelectedCache(found);
    onChange?.(found);
  };

  const handleQuickCreate = async (values: QuickCreateFormValues) => {
    try {
      const created = await createPatientMutation.mutateAsync({
        fullName: values.fullName.trim(),
        dob: values.dob.format('YYYY-MM-DD'),
        gender: values.gender,
        idCard: values.idCard.trim(),
        phone: values.phone.trim(),
        allergyNote: values.allergyNote?.trim() || undefined,
      });

      setSelectedCache(created);
      onChange?.(created);
      message.success(`Đã tạo hồ sơ ${created.patientCode}`);
      form.resetFields();
      setQuickCreateOpen(false);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'DUPLICATE_ID_CARD' || err.status === 409) {
          form.setFields([{ name: 'idCard', errors: [err.message] }]);
        } else {
          message.error(err.message);
        }
      } else {
        message.error('Tạo hồ sơ bệnh nhân thất bại.');
      }
    }
  };

  return (
    <>
      <Space.Compact style={{ width: '100%' }}>
        <Select
          showSearch
          allowClear
          disabled={disabled}
          value={value?.id}
          placeholder={placeholder}
          filterOption={false}
          loading={isFetching}
          onSearch={setSearchInput}
          onChange={handleSelectChange}
          options={options}
          style={{ width: '100%' }}
          notFoundContent={
            isFetching ? (
              <Typography.Text type="secondary">Đang tìm kiếm...</Typography.Text>
            ) : (
              <Typography.Text type="secondary">Không tìm thấy bệnh nhân phù hợp</Typography.Text>
            )
          }
        />
        <Button
          type="default"
          icon={<PlusOutlined />}
          disabled={disabled}
          onClick={() => setQuickCreateOpen(true)}
        >
          Tạo bệnh nhân mới
        </Button>
      </Space.Compact>

      <Modal
        title="Tạo nhanh hồ sơ bệnh nhân"
        open={quickCreateOpen}
        onCancel={() => {
          form.resetFields();
          setQuickCreateOpen(false);
        }}
        onOk={() => form.submit()}
        okText="Tạo và chọn"
        cancelText="Hủy"
        confirmLoading={createPatientMutation.isPending}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(vals) => void handleQuickCreate(vals)}
          initialValues={{ gender: Gender.Male }}
        >
          <Form.Item
            label="Họ và tên"
            name="fullName"
            rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
          >
            <Input placeholder="Nguyễn Văn An" />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item
                label="Ngày sinh"
                name="dob"
                rules={[{ required: true, message: 'Vui lòng chọn ngày sinh' }]}
              >
                <DatePicker
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                  disabledDate={(current) =>
                    Boolean(current && current.isAfter(dayjs().endOf('day')))
                  }
                />
              </Form.Item>
            </Col>
            <Col span={12}>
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
            <Col span={12}>
              <Form.Item
                label="Số CCCD"
                name="idCard"
                rules={[
                  { required: true, message: 'Vui lòng nhập CCCD' },
                  { pattern: /^\d{12}$/, message: 'CCCD phải gồm đúng 12 chữ số' },
                ]}
              >
                <Input maxLength={12} placeholder="12 chữ số" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Số điện thoại"
                name="phone"
                rules={[
                  { required: true, message: 'Vui lòng nhập SĐT' },
                  {
                    pattern: /^\d{10}$/,
                    message: 'SĐT phải gồm đúng 10 chữ số',
                  },
                ]}
              >
                <Input maxLength={10} placeholder="10 chữ số" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Ghi chú dị ứng (nếu có)" name="allergyNote">
            <Input.TextArea rows={2} placeholder="Ví dụ: Dị ứng Penicillin" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
