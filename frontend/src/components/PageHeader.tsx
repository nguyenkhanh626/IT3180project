import { Space, Typography } from 'antd';
import type { ReactNode } from 'react';

const { Title, Text } = Typography;

interface PageHeaderProps {
  title: string;
  description?: string;
  extra?: ReactNode;
}

/** Tiêu đề trang thống nhất (Ant Design 5 đã bỏ component PageHeader cũ). */
export default function PageHeader({ title, description, extra }: PageHeaderProps) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 16,
        marginBottom: 16,
      }}
    >
      <Space direction="vertical" size={0}>
        <Title level={4} style={{ margin: 0 }}>
          {title}
        </Title>
        {description ? <Text type="secondary">{description}</Text> : null}
      </Space>
      {extra ? <div>{extra}</div> : null}
    </div>
  );
}
