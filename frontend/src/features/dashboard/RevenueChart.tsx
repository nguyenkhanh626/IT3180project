import { Card, Empty, Typography } from 'antd';
import dayjs from 'dayjs';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DailyRevenueItem } from '@/shared/types/models';
import { formatCurrency, formatDate } from '@/shared/utils/format';

interface RevenueChartProps {
  daily: DailyRevenueItem[];
  from: string;
  to: string;
  loading: boolean;
}

interface RevenueChartPoint {
  date: string;
  label: string;
  consultation: number;
  service: number;
  medicine: number;
}

/** Số ngày tối đa còn bù các ngày không phát sinh doanh thu (tránh dựng quá nhiều cột). */
const MAX_PADDED_DAYS = 92;

function toPoint(item: DailyRevenueItem): RevenueChartPoint {
  return {
    date: dayjs(item.date).format('YYYY-MM-DD'),
    label: dayjs(item.date).format('DD/MM'),
    consultation: item.byType.consultation,
    service: item.byType.service,
    medicine: item.byType.medicine,
  };
}

/** API chỉ trả ngày có hóa đơn đã thanh toán -> bù ngày trống để trục thời gian liên tục. */
function buildChartData(daily: DailyRevenueItem[], from: string, to: string): RevenueChartPoint[] {
  const start = dayjs(from);
  const end = dayjs(to);
  const totalDays = end.diff(start, 'day') + 1;
  if (!start.isValid() || !end.isValid() || totalDays < 1 || totalDays > MAX_PADDED_DAYS) {
    return daily.map(toPoint);
  }

  const dailyMap = new Map(daily.map((item) => [dayjs(item.date).format('YYYY-MM-DD'), item]));
  const points: RevenueChartPoint[] = [];
  for (let index = 0; index < totalDays; index += 1) {
    const cursor = start.add(index, 'day');
    const key = cursor.format('YYYY-MM-DD');
    const item = dailyMap.get(key);
    points.push({
      date: key,
      label: cursor.format('DD/MM'),
      consultation: item?.byType.consultation ?? 0,
      service: item?.byType.service ?? 0,
      medicine: item?.byType.medicine ?? 0,
    });
  }
  return points;
}

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace('.', ',')} tỷ`;
  }
  if (value >= 1_000_000) {
    return `${Math.round(value / 1_000_000)} tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)} ng`;
  }
  return `${value}`;
}

interface TooltipPayloadItem {
  dataKey?: string | number;
  name?: string | number;
  value?: number | string;
  color?: string;
  payload?: RevenueChartPoint;
}

interface RevenueTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}

function RevenueTooltip({ active, payload }: RevenueTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const total = payload.reduce((sum, item) => sum + Number(item.value ?? 0), 0);
  return (
    <div
      style={{
        background: '#fff',
        borderRadius: 6,
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
        padding: '8px 12px',
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: 4 }}>
        {formatDate(payload[0]?.payload?.date)}
      </div>
      {payload.map((item) => (
        <div key={String(item.dataKey)} style={{ fontSize: 12 }}>
          <span
            style={{
              background: item.color ?? '#999',
              borderRadius: 4,
              display: 'inline-block',
              height: 8,
              marginRight: 6,
              width: 8,
            }}
          />
          {item.name}: {formatCurrency(Number(item.value ?? 0))}
        </div>
      ))}
      <div style={{ borderTop: '1px solid #f0f0f0', fontWeight: 600, marginTop: 4, paddingTop: 4 }}>
        Tổng: {formatCurrency(total)}
      </div>
    </div>
  );
}

export default function RevenueChart({ daily, from, to, loading }: RevenueChartProps) {
  const data = buildChartData(daily, from, to);
  const hasRevenue = data.some((point) => point.consultation + point.service + point.medicine > 0);

  return (
    <Card
      title="Doanh thu theo ngày"
      loading={loading}
      extra={
        <Typography.Text type="secondary">
          {formatDate(from)} – {formatDate(to)}
        </Typography.Text>
      }
    >
      {hasRevenue ? (
        <ResponsiveContainer height={320} width="100%">
          <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              fontSize={12}
              interval="preserveStartEnd"
              minTickGap={16}
              tickMargin={8}
            />
            <YAxis fontSize={12} tickFormatter={formatCompactVnd} width={70} />
            <Tooltip content={<RevenueTooltip />} />
            <Legend />
            <Bar dataKey="consultation" fill="#1677ff" name="Khám bệnh" stackId="revenue" />
            <Bar dataKey="service" fill="#722ed1" name="CLS" stackId="revenue" />
            <Bar
              dataKey="medicine"
              fill="#13c2c2"
              name="Thuốc"
              radius={[4, 4, 0, 0]}
              stackId="revenue"
            />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <Empty description="Chưa có doanh thu trong khoảng ngày đã chọn" />
      )}
    </Card>
  );
}
