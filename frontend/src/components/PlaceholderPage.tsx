import { Card, Result } from 'antd';
import PageHeader from './PageHeader';

interface PlaceholderPageProps {
  title: string;
  owner?: string;
}

/**
 * Trang tạm cho các màn hình thuộc TV2-TV5: route đã được khai báo sẵn,
 * chỉ cần thay bằng component thật khi hoàn thiện chức năng.
 */
export default function PlaceholderPage({ title, owner }: PlaceholderPageProps) {
  return (
    <div>
      <PageHeader title={title} description={owner ? `Phụ trách: ${owner}` : undefined} />
      <Card>
        <Result
          status="info"
          title="Màn hình đang được phát triển"
          subTitle="Route đã được đăng ký. Khi hoàn thiện, thay PlaceholderPage bằng component chức năng."
        />
      </Card>
    </div>
  );
}
