import { Alert, Collapse, Descriptions, Divider, Drawer, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { AUDIT_ACTION_COLORS, AUDIT_ACTION_LABELS, AUDIT_ENTITY_LABELS } from '@/shared/constants';
import { ROLE_LABELS } from '@/shared/constants/navigation';
import type { AuditLogItem } from '@/shared/types/models';
import { formatDateTime } from '@/shared/utils/format';

const { Text } = Typography;

interface ChangedField {
  key: string;
  before: unknown;
  after: unknown;
}

/** Hiển thị giá trị JSONB (snake_case) thành chuỗi dễ đọc. */
function formatValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '-';
  }
  if (typeof value === 'boolean') {
    return value ? 'Có' : 'Không';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

/** Danh sách trường thực sự khác nhau giữa before và after. */
function collectChangedFields(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): ChangedField[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const changed: ChangedField[] = [];
  keys.forEach((key) => {
    const previous = before?.[key];
    const next = after?.[key];
    if (JSON.stringify(previous) !== JSON.stringify(next)) {
      changed.push({ key, before: previous, after: next });
    }
  });
  return changed.sort((a, b) => a.key.localeCompare(b.key));
}

function JsonBlock({ value }: { value: Record<string, unknown> | null }) {
  if (!value) {
    return <Text type="secondary">Không có dữ liệu.</Text>;
  }
  return (
    <pre
      style={{
        margin: 0,
        maxHeight: 280,
        overflow: 'auto',
        fontSize: 12,
        background: '#fafafa',
        border: '1px solid #f0f0f0',
        borderRadius: 6,
        padding: 12,
      }}
    >
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

const CHANGE_COLUMNS: ColumnsType<ChangedField> = [
  { title: 'Trường', dataIndex: 'key', key: 'key', width: 180 },
  {
    title: 'Trước',
    dataIndex: 'before',
    key: 'before',
    render: (value: unknown) => formatValue(value),
  },
  {
    title: 'Sau',
    dataIndex: 'after',
    key: 'after',
    render: (value: unknown) => formatValue(value),
  },
];

interface AuditLogDetailDrawerProps {
  log: AuditLogItem | null;
  onClose: () => void;
}

/** Drawer xem chi tiết một bản ghi audit: thông tin chung, các trường thay đổi và JSON gốc. */
export default function AuditLogDetailDrawer({ log, onClose }: AuditLogDetailDrawerProps) {
  const changedFields = log ? collectChangedFields(log.before, log.after) : [];

  return (
    <Drawer
      open={log !== null}
      onClose={onClose}
      width={760}
      title="Chi tiết nhật ký thao tác"
      styles={{ body: { paddingBottom: 24 } }}
    >
      {log ? (
        <>
          <Descriptions
            bordered
            size="small"
            column={1}
            items={[
              {
                key: 'createdAt',
                label: 'Thời gian',
                children: formatDateTime(log.createdAt),
              },
              {
                key: 'action',
                label: 'Thao tác',
                children: (
                  <Tag color={AUDIT_ACTION_COLORS[log.action]}>
                    {AUDIT_ACTION_LABELS[log.action] ?? log.action}
                  </Tag>
                ),
              },
              {
                key: 'entity',
                label: 'Đối tượng',
                children: `${AUDIT_ENTITY_LABELS[log.entity] ?? log.entity} (${log.entity})`,
              },
              {
                key: 'entityId',
                label: 'Mã bản ghi',
                children: log.entityId ? <Text copyable>{log.entityId}</Text> : '-',
              },
              {
                key: 'actor',
                label: 'Người thực hiện',
                children: log.actor
                  ? `${log.actor.fullName} (${log.actor.username} - ${
                      ROLE_LABELS[log.actor.role] ?? log.actor.role
                    })`
                  : 'Tài khoản đã bị xoá',
              },
              {
                key: 'ip',
                label: 'Địa chỉ IP',
                children: log.ip ?? '-',
              },
            ]}
          />

          <Divider orientation="left" plain>
            Thay đổi dữ liệu
          </Divider>
          {changedFields.length === 0 ? (
            <Alert type="info" showIcon message="Không có trường dữ liệu thay đổi được ghi nhận." />
          ) : (
            <Table<ChangedField>
              rowKey="key"
              size="small"
              columns={CHANGE_COLUMNS}
              dataSource={changedFields}
              pagination={false}
              scroll={{ x: 620 }}
            />
          )}

          <Divider orientation="left" plain>
            Dữ liệu gốc (JSONB)
          </Divider>
          <Collapse
            items={[
              {
                key: 'before',
                label: 'Trước thao tác (before)',
                children: <JsonBlock value={log.before} />,
              },
              {
                key: 'after',
                label: 'Sau thao tác (after)',
                children: <JsonBlock value={log.after} />,
              },
            ]}
          />
        </>
      ) : null}
    </Drawer>
  );
}
