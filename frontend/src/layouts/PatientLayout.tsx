import { LogoutOutlined, MedicineBoxOutlined } from '@ant-design/icons';
import { Button, Layout, Menu, Space, Typography, theme, type MenuProps } from 'antd';
import { useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import { APP_NAME } from '@/shared/constants';
import { NAV_BY_ROLE } from '@/shared/constants/navigation';

const { Header, Content, Footer } = Layout;
const { Text, Title } = Typography;

export default function PatientLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = theme.useToken();

  const items = useMemo<MenuProps['items']>(() => {
    if (!user) {
      return [];
    }
    return NAV_BY_ROLE[user.role].map((nav) => ({ key: nav.path, label: nav.label }));
  }, [user]);

  const selectedKey = useMemo(() => {
    if (!user) {
      return '';
    }
    const nav = NAV_BY_ROLE[user.role];
    const matched = nav.find(
      (item) => location.pathname === item.path || location.pathname.startsWith(`${item.path}/`),
    );
    return matched?.path ?? nav[0]?.path ?? '';
  }, [user, location.pathname]);

  const handleLogout = async (): Promise<void> => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          background: token.colorBgContainer,
          display: 'flex',
          alignItems: 'center',
          gap: 24,
          paddingInline: 24,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
          <MedicineBoxOutlined style={{ color: token.colorPrimary, fontSize: 20 }} />
          <Title level={5} style={{ margin: 0 }}>
            {APP_NAME}
          </Title>
        </div>
        <Menu
          mode="horizontal"
          selectedKeys={[selectedKey]}
          items={items}
          onClick={({ key }) => navigate(key)}
          style={{ flex: 1, minWidth: 0, borderBottom: 'none' }}
        />
        <Space size="small">
          <Text strong>{user?.fullName}</Text>
          <Button icon={<LogoutOutlined />} onClick={() => void handleLogout()}>
            Đăng xuất
          </Button>
        </Space>
      </Header>
      <Content style={{ padding: 24 }}>
        <Outlet />
      </Content>
      <Footer style={{ textAlign: 'center' }}>IT3180 - Đồ án Quản lý Khám Chữa Bệnh</Footer>
    </Layout>
  );
}
