import { Tag } from 'antd';

const STATUS_MAP: Record<string, { color: string; label: string }> = {
  pending: { color: 'gold', label: 'Chờ xác nhận' },
  confirmed: { color: 'blue', label: 'Đã xác nhận' },
  checked_in: { color: 'cyan', label: 'Đã tiếp đón' },
  in_progress: { color: 'processing', label: 'Đang xử lý' },
  completed: { color: 'green', label: 'Hoàn thành' },
  cancelled: { color: 'red', label: 'Đã huỷ' },
  no_show: { color: 'volcano', label: 'Không đến' },
  ordered: { color: 'blue', label: 'Đã chỉ định' },
  finalized: { color: 'green', label: 'Đã hoàn tất' },
  draft: { color: 'default', label: 'Nháp' },
  issued: { color: 'blue', label: 'Đã phát hành' },
  dispensed: { color: 'green', label: 'Đã phát' },
  paid: { color: 'green', label: 'Đã thanh toán' },
};

interface StatusTagProps {
  status: string;
  label?: string;
}

/** Hiển thị trạng thái nghiệp vụ dưới dạng Tag màu, dùng chung cho các phân hệ. */
export default function StatusTag({ status, label }: StatusTagProps) {
  const meta = STATUS_MAP[status] ?? { color: 'default', label: status };
  return <Tag color={meta.color}>{label ?? meta.label}</Tag>;
}
