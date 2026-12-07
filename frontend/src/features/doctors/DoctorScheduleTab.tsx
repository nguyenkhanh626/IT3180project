import { DeleteOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { Button, Card, Col, message, Row, Select, Space, Table, Tag, TimePicker } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import {
  DoctorScheduleItem,
  DoctorSummary,
  fetchDoctorSchedules,
  fetchDoctors,
  updateDoctorSchedules,
} from '../../shared/api/doctors.api';

interface DayRow {
  weekday: number;
  label: string;
}

const WEEKDAYS: DayRow[] = [
  { weekday: 1, label: 'Thứ 2' },
  { weekday: 2, label: 'Thứ 3' },
  { weekday: 3, label: 'Thứ 4' },
  { weekday: 4, label: 'Thứ 5' },
  { weekday: 5, label: 'Thứ 6' },
  { weekday: 6, label: 'Thứ 7' },
  { weekday: 7, label: 'Chủ nhật' },
];

function formatHhMm(timeStr: string): string {
  return timeStr.slice(0, 5);
}

function toHhMmSs(timeStr: string): string {
  return timeStr.length === 5 ? `${timeStr}:00` : timeStr;
}

export function DoctorScheduleTab() {
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | undefined>(undefined);
  const [schedules, setSchedules] = useState<DoctorScheduleItem[]>([]);
  const [newShiftByDay, setNewShiftByDay] = useState<
    Record<number, { start: string; end: string }>
  >({});
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoadingDoctors(true);
    fetchDoctors()
      .then((list) => {
        setDoctors(list);
        if (list.length > 0) {
          setSelectedDoctorId(list[0].id);
        }
      })
      .catch(() => {
        message.error('Không tải được danh sách bác sĩ');
      })
      .finally(() => setLoadingDoctors(false));
  }, []);

  useEffect(() => {
    if (!selectedDoctorId) {
      setSchedules([]);
      return;
    }

    setLoadingSchedules(true);
    fetchDoctorSchedules(selectedDoctorId)
      .then((items) => {
        setSchedules(
          items.map((item) => ({
            weekday: item.weekday,
            startTime: formatHhMm(item.startTime),
            endTime: formatHhMm(item.endTime),
            slotMinutes: item.slotMinutes ?? 30,
          })),
        );
      })
      .catch(() => {
        message.error('Không tải được lịch làm việc của bác sĩ');
      })
      .finally(() => setLoadingSchedules(false));
  }, [selectedDoctorId]);

  const schedulesByDay = useMemo(() => {
    const map: Record<number, DoctorScheduleItem[]> = {};
    for (const day of WEEKDAYS) {
      map[day.weekday] = [];
    }
    schedules.forEach((item, idx) => {
      if (!map[item.weekday]) {
        map[item.weekday] = [];
      }
      map[item.weekday].push({ ...item, id: `${item.weekday}-${idx}` });
    });
    return map;
  }, [schedules]);

  const handleAddShift = (weekday: number) => {
    const draft = newShiftByDay[weekday];
    if (!draft?.start || !draft?.end) {
      message.warning('Vui lòng chọn giờ bắt đầu và giờ kết thúc');
      return;
    }

    setSchedules((prev) => [
      ...prev,
      {
        weekday,
        startTime: draft.start,
        endTime: draft.end,
        slotMinutes: 30,
      },
    ]);
  };

  const handleRemoveShift = (weekday: number, indexInDay: number) => {
    let seen = 0;
    setSchedules((prev) =>
      prev.filter((item) => {
        if (item.weekday !== weekday) return true;
        const match = seen === indexInDay;
        seen += 1;
        return !match;
      }),
    );
  };

  const handleSave = async () => {
    if (!selectedDoctorId) return;
    setSaving(true);
    try {
      const payload = schedules.map((item) => ({
        weekday: item.weekday,
        startTime: toHhMmSs(item.startTime),
        endTime: toHhMmSs(item.endTime),
        slotMinutes: item.slotMinutes ?? 30,
      }));
      const saved = await updateDoctorSchedules(selectedDoctorId, payload);
      setSchedules(
        saved.map((item) => ({
          weekday: item.weekday,
          startTime: formatHhMm(item.startTime),
          endTime: formatHhMm(item.endTime),
          slotMinutes: item.slotMinutes ?? 30,
        })),
      );
      message.success('Đã lưu lịch làm việc tuần');
    } catch (err: unknown) {
      const apiMsg =
        (err as { response?: { data?: { message?: string | string[] } } })?.response?.data
          ?.message;
      const text = Array.isArray(apiMsg)
        ? apiMsg.join(', ')
        : apiMsg || 'Lưu lịch làm việc thất bại';
      message.error(text);
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnsType<DayRow> = [
    {
      title: 'Ngày trong tuần',
      dataIndex: 'label',
      key: 'label',
      width: 140,
      render: (label: string) => <strong>{label}</strong>,
    },
    {
      title: 'Các ca làm việc',
      key: 'shifts',
      render: (_, row) => {
        const dayShifts = schedulesByDay[row.weekday] ?? [];
        if (dayShifts.length === 0) {
          return <span style={{ color: '#999' }}>Nghỉ</span>;
        }
        return (
          <Space wrap>
            {dayShifts.map((shift, idx) => (
              <Tag
                key={`${row.weekday}-${shift.startTime}-${shift.endTime}-${idx}`}
                color="blue"
                closable
                closeIcon={<DeleteOutlined />}
                onClose={(e) => {
                  e.preventDefault();
                  handleRemoveShift(row.weekday, idx);
                }}
              >
                {formatHhMm(shift.startTime)} - {formatHhMm(shift.endTime)}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Thêm ca (HH:mm)',
      key: 'add',
      width: 310,
      render: (_, row) => {
        const current = newShiftByDay[row.weekday];
        const rangeValue: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null =
          current?.start && current?.end
            ? [dayjs(current.start, 'HH:mm'), dayjs(current.end, 'HH:mm')]
            : null;

        return (
          <Space>
            <TimePicker.RangePicker
              format="HH:mm"
              minuteStep={30}
              value={rangeValue}
              onChange={(values) => {
                setNewShiftByDay((prev) => ({
                  ...prev,
                  [row.weekday]: {
                    start: values?.[0] ? values[0].format('HH:mm') : '',
                    end: values?.[1] ? values[1].format('HH:mm') : '',
                  },
                }));
              }}
            />
            <Button
              icon={<PlusOutlined />}
              onClick={() => handleAddShift(row.weekday)}
            >
              Thêm
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <Card>
      <Row gutter={[16, 16]} align="middle" justify="space-between" style={{ marginBottom: 16 }}>
        <Col flex="auto">
          <Space wrap>
            <span>Chọn bác sĩ:</span>
            <Select
              style={{ minWidth: 320 }}
              loading={loadingDoctors}
              value={selectedDoctorId}
              onChange={(val) => setSelectedDoctorId(val)}
              placeholder="Chọn bác sĩ"
              options={doctors.map((doc) => ({
                value: doc.id,
                label: `${doc.user?.fullName ?? doc.user?.username ?? doc.id} — ${
                  doc.specialty?.name ?? ''
                }`,
              }))}
            />
          </Space>
        </Col>
        <Col>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            disabled={!selectedDoctorId}
            onClick={handleSave}
          >
            Lưu lịch tuần
          </Button>
        </Col>
      </Row>

      <Table
        rowKey="weekday"
        loading={loadingSchedules}
        columns={columns}
        dataSource={WEEKDAYS}
        pagination={false}
        scroll={{ x: 700 }}
      />
    </Card>
  );
}