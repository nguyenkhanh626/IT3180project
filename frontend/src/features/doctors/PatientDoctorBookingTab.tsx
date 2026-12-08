import { CalendarOutlined, ClockCircleOutlined, SearchOutlined } from '@ant-design/icons';
import {
  App as AntdApp,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import {
  type AvailableSlot,
  type DoctorSummary,
  fetchDoctorSlots,
  fetchDoctors,
} from '@/shared/api/doctors.api';
import { http } from '@/shared/api/http';

interface SpecialtyOption {
  id: string;
  name: string;
}

interface BookingFormValues {
  reason: string;
  notes?: string;
}

export function PatientDoctorBookingTab() {
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<BookingFormValues>();

  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string | undefined>(undefined);
  const [searchKeyword, setSearchKeyword] = useState('');

  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);

  const [selectedDoctor, setSelectedDoctor] = useState<DoctorSummary | null>(null);
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [bookingSlot, setBookingSlot] = useState<AvailableSlot | null>(null);
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [allSpecialties, setAllSpecialties] = useState<SpecialtyOption[]>([]);

  useEffect(() => {
    http
      .get('/catalog/specialties')
      .then((res) => {
        const list = res.data?.data ?? res.data ?? [];
        setAllSpecialties(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        // Bỏ qua nếu endpoint chuyên khoa nằm ở đường dẫn khác hoặc đã lấy từ doctors.
      });
  }, []);

  useEffect(() => {
    setLoadingDoctors(true);
    fetchDoctors(selectedSpecialtyId)
      .then((list) => {
        setDoctors(list);
        if (!selectedSpecialtyId) {
          const map = new Map<string, string>();
          for (const doc of list) {
            if (doc.specialty?.id && doc.specialty?.name) {
              map.set(doc.specialty.id, doc.specialty.name);
            }
          }
          setAllSpecialties(Array.from(map.entries()).map(([id, name]) => ({ id, name })));
        }
        if (list.length > 0) {
          setSelectedDoctor((prev) =>
            prev && list.some((d) => d.id === prev.id) ? prev : list[0],
          );
        } else {
          setSelectedDoctor(null);
        }
      })
      .catch(() => {
        message.error('Không tải được danh sách bác sĩ.');
      })
      .finally(() => setLoadingDoctors(false));
  }, [selectedSpecialtyId, message]);

  const loadSlots = async (doctorId: string, dateStr: string) => {
    setLoadingSlots(true);
    try {
      const data = await fetchDoctorSlots(doctorId, dateStr);
      setSlots(Array.isArray(data) ? data : []);
    } catch {
      message.error('Không tải được danh sách slot trống.');
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (!selectedDoctor) {
      setSlots([]);
      return;
    }
    void loadSlots(selectedDoctor.id, selectedDate.format('YYYY-MM-DD'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDoctor, selectedDate]);

  const filteredDoctors = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    if (!kw) return doctors;
    return doctors.filter((doc) => {
      const name = (doc.user?.fullName ?? doc.user?.username ?? '').toLowerCase();
      const license = (doc.licenseNumber ?? '').toLowerCase();
      const spec = (doc.specialty?.name ?? '').toLowerCase();
      return name.includes(kw) || license.includes(kw) || spec.includes(kw);
    });
  }, [doctors, searchKeyword]);

  const handleConfirmBooking = async (values: BookingFormValues) => {
    if (!selectedDoctor || !bookingSlot) return;
    setSubmittingBooking(true);
    try {
      const dateStr = selectedDate.format('YYYY-MM-DD');
      await http.post('/appointments', {
        doctorId: selectedDoctor.id,
        appointmentDate: dateStr,
        startTime: `${bookingSlot.startTime}:00`,
        endTime: `${bookingSlot.endTime}:00`,
        reason: values.reason.trim(),
        notes: values.notes?.trim() || undefined,
      });
      message.success(
        `Đã đặt lịch khám ${bookingSlot.startTime} - ${bookingSlot.endTime} ngày ${dateStr}.`,
      );
      form.resetFields();
      setBookingSlot(null);
      await loadSlots(selectedDoctor.id, dateStr);
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string | string[] } } })?.response
        ?.data?.message;
      const text = Array.isArray(apiMsg) ? apiMsg.join(', ') : apiMsg || 'Đặt lịch thất bại.';
      message.error(text);
    } finally {
      setSubmittingBooking(false);
    }
  };

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm bác sĩ, số CCHN, chuyên khoa"
            style={{ width: 280 }}
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
          />
          <Select
            allowClear
            placeholder="Lọc theo chuyên khoa"
            style={{ width: 240 }}
            value={selectedSpecialtyId}
            onChange={(val) => setSelectedSpecialtyId(val)}
            options={allSpecialties.map((s) => ({ value: s.id, label: s.name }))}
          />
        </Space>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Danh sách bác sĩ" loading={loadingDoctors}>
            {filteredDoctors.length === 0 ? (
              <Empty description="Không có bác sĩ phù hợp" />
            ) : (
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                {filteredDoctors.map((doc) => {
                  const isSelected = selectedDoctor?.id === doc.id;
                  return (
                    <Card
                      key={doc.id}
                      size="small"
                      hoverable
                      onClick={() => setSelectedDoctor(doc)}
                      style={{
                        borderColor: isSelected ? '#1677ff' : undefined,
                        backgroundColor: isSelected ? '#f0f7ff' : undefined,
                      }}
                    >
                      <Space direction="vertical" size={4} style={{ width: '100%' }}>
                        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                          <Typography.Text strong>
                            {doc.user?.fullName ?? doc.user?.username ?? doc.id}
                          </Typography.Text>
                          {doc.specialty?.name ? (
                            <Tag color="blue">{doc.specialty.name}</Tag>
                          ) : null}
                        </Space>
                        <Typography.Text type="secondary">
                          CCHN: {doc.licenseNumber}
                        </Typography.Text>
                        {doc.bio ? (
                          <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ marginBottom: 0 }}>
                            {doc.bio}
                          </Typography.Paragraph>
                        ) : null}
                      </Space>
                    </Card>
                  );
                })}
              </Space>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card
            title={
              selectedDoctor
                ? `Khung giờ trống — ${selectedDoctor.user?.fullName ?? selectedDoctor.licenseNumber}`
                : 'Khung giờ trống'
            }
            extra={
              <Space>
                <CalendarOutlined />
                <DatePicker
                  value={selectedDate}
                  onChange={(val) => {
                    if (val) setSelectedDate(val);
                  }}
                  format="YYYY-MM-DD"
                  allowClear={false}
                />
              </Space>
            }
          >
            {!selectedDoctor ? (
              <Empty description="Chọn một bác sĩ để xem khung giờ trống" />
            ) : loadingSlots ? (
              <div style={{ textAlign: 'center', padding: 24 }}>
                <Spin />
              </div>
            ) : slots.length === 0 ? (
              <Empty description="Không có khung giờ trống trong ngày đã chọn" />
            ) : (
              <Space wrap size={[8, 8]}>
                {slots.map((slot) => (
                  <Button
                    key={`${slot.startTime}-${slot.endTime}`}
                    icon={<ClockCircleOutlined />}
                    onClick={() => setBookingSlot(slot)}
                  >
                    {slot.startTime} - {slot.endTime}
                  </Button>
                ))}
              </Space>
            )}
          </Card>
        </Col>
      </Row>

      <Modal
        title="Xác nhận đặt lịch khám"
        open={bookingSlot !== null}
        confirmLoading={submittingBooking}
        onCancel={() => {
          setBookingSlot(null);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        okText="Đặt lịch"
        cancelText="Huỷ"
      >
        {selectedDoctor && bookingSlot ? (
          <Space direction="vertical" style={{ width: '100%', marginBottom: 12 }}>
            <Typography.Text>
              <strong>Bác sĩ:</strong>{' '}
              {selectedDoctor.user?.fullName ?? selectedDoctor.licenseNumber}
            </Typography.Text>
            <Typography.Text>
              <strong>Ngày khám:</strong> {selectedDate.format('YYYY-MM-DD')}
            </Typography.Text>
            <Typography.Text>
              <strong>Khung giờ:</strong> {bookingSlot.startTime} - {bookingSlot.endTime}
            </Typography.Text>
          </Space>
        ) : null}

        <Form form={form} layout="vertical" onFinish={handleConfirmBooking}>
          <Form.Item
            name="reason"
            label="Lý do khám / Triệu chứng"
            rules={[{ required: true, message: 'Vui lòng nhập lý do khám' }]}
          >
            <Input placeholder="Ví dụ: Khám tổng quát, tái khám..." />
          </Form.Item>
          <Form.Item name="notes" label="Ghi chú thêm">
            <Input.TextArea rows={2} placeholder="Không bắt buộc" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
