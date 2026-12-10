import { ReloadOutlined } from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { Button, DatePicker, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import type { QueryAuditLogsParams } from '@/shared/api/audit-logs.api';
import {
  AUDIT_ACTION_COLORS,
  AUDIT_ACTION_LABELS,
  AUDIT_ENTITY_LABELS,
  AUDIT_ENTITY_OPTIONS,
} from '@/shared/constants';
import { ROLE_LABELS } from '@/shared/constants/navigation';
import { AuditAction } from '@/shared/types/enums';
import type { AuditLogItem } from '@/shared/types/models';
import { formatDateTime } from '@/shared/utils/format';
import AuditLogDetailDrawer from './AuditLogDetailDrawer';
import { auditLogKeys, useAuditActorsQuery, useAuditLogsQuery } from './useAuditLogs';

const { RangePicker } = DatePicker;
const { Text } = Typography;

type AuditRange = [Dayjs, Dayjs];

const RANGE_PRESETS: Array<{ label: string; value: AuditRange }> = [
  { label: 'Hôm nay', value: [dayjs(), dayjs()] },
  { label: '7 ngày qua', value: [dayjs().subtract(6, 'day'), dayjs()] },
  { label: '30 ngày qua', value: [dayjs().subtract(29, 'day'), dayjs()] },
  { label: 'Tháng này', value: [dayjs().startOf('month'), dayjs()] },
];

const ACTION_OPTIONS = Object.values(AuditAction).map((value) => ({
  value,
  label: AUDIT_ACTION_LABELS[value],
}));

/**
 * Tab "Audit log" (TV1-13): lọc nhật ký thao tác theo đối tượng, loại thao tác,
 * người thực hiện và khoảng thời gian; bấm "Xem" để xem before/after.
 */
export default function AuditLogTab() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [entity, setEntity] = useState<string | undefined>(undefined);
  const [action, setAction] = useState<AuditAction | undefined>(undefined);
  const [actorId, setActorId] = useState<string | undefined>(undefined);
  const [range, setRange] = useState<AuditRange | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const params: QueryAuditLogsParams = {
    entity: entity || undefined,
    action,
    actorId,
    from: range ? range[0].format('YYYY-MM-DD') : undefined,
    to: range ? range[1].format('YYYY-MM-DD') : undefined,
    page,
    limit,
  };

  const { data, isFetching } = useAuditLogsQuery(params);
  const actorsQuery = useAuditActorsQuery();

  const actorOptions = (actorsQuery.data?.data ?? []).map((user) => ({
    value: user.id,
    label: `${user.fullName} (${user.username})`,
  }));

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: auditLogKeys.all });
  };

  const columns: ColumnsType<AuditLogItem> = [
    {
      title: 'Thời gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: 'Thao tác',
      dataIndex: 'action',
      key: 'action',
      width: 190,
      render: (value: AuditAction) => (
        <Tag color={AUDIT_ACTION_COLORS[value]}>{AUDIT_ACTION_LABELS[value] ?? value}</Tag>
      ),
    },
    {
      title: 'Đối tượng',
      dataIndex: 'entity',
      key: 'entity',
      width: 150,
      render: (value: string) => (
        <Space direction="vertical" size={0}>
          <Text>{AUDIT_ENTITY_LABELS[value] ?? value}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {value}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Mã bản ghi',
      dataIndex: 'entityId',
      key: 'entityId',
      width: 190,
      render: (value: string | null) =>
        value ? (
          <Text style={{ maxWidth: 170 }} ellipsis={{ tooltip: value }} copyable={{ text: value }}>
            {value}
          </Text>
        ) : (
          '-'
        ),
    },
    {
      title: 'Người thực hiện',
      dataIndex: 'actor',
      key: 'actor',
      width: 210,
      render: (_, record) =>
        record.actor ? (
          <Space direction="vertical" size={0}>
            <Text>{record.actor.fullName}</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.actor.username} - {ROLE_LABELS[record.actor.role] ?? record.actor.role}
            </Text>
          </Space>
        ) : (
          <Text type="secondary">Tài khoản đã bị xoá</Text>
        ),
    },
    {
      title: 'Địa chỉ IP',
      dataIndex: 'ip',
      key: 'ip',
      width: 130,
      render: (value: string | null) => value ?? '-',
    },
    {
      title: 'Chi tiết',
      key: 'detail',
      width: 90,
      fixed: 'right',
      render: (_, record) => (
        <Button size="small" onClick={() => setSelectedLog(record)}>
          Xem
        </Button>
      ),
    },
  ];

  return (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder="Đối tượng"
          style={{ width: 170 }}
          options={AUDIT_ENTITY_OPTIONS}
          value={entity}
          onChange={(value) => {
            setPage(1);
            setEntity(value);
          }}
        />
        <Select
          allowClear
          placeholder="Loại thao tác"
          style={{ width: 210 }}
          options={ACTION_OPTIONS}
          value={action}
          onChange={(value) => {
            setPage(1);
            setAction(value);
          }}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Người thực hiện"
          style={{ width: 230 }}
          loading={actorsQuery.isFetching}
          options={actorOptions}
          value={actorId}
          onChange={(value) => {
            setPage(1);
            setActorId(value);
          }}
        />
        <RangePicker
          format="DD/MM/YYYY"
          presets={RANGE_PRESETS}
          value={range}
          onChange={(values) => {
            setPage(1);
            const [start, end] = values ?? [];
            setRange(start && end ? [start, end] : null);
          }}
        />
        <Button icon={<ReloadOutlined />} onClick={refresh}>
          Làm mới
        </Button>
      </Space>

      <Table<AuditLogItem>
        rowKey="id"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isFetching}
        scroll={{ x: 1120 }}
        locale={{ emptyText: 'Chưa có nhật ký thao tác nào' }}
        pagination={{
          current: data?.meta.page ?? page,
          pageSize: data?.meta.limit ?? limit,
          total: data?.meta.total ?? 0,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50, 100],
          showTotal: (total) => `Tổng ${total} bản ghi`,
          onChange: (nextPage, nextLimit) => {
            setPage(nextPage);
            setLimit(nextLimit);
          },
        }}
      />

      <AuditLogDetailDrawer log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
}
