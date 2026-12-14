import { LogoutOutlined, MedicineBoxOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import {
  Avatar,
  Badge,
  Button,
  Layout,
  Menu,
  Space,
  Tag,
  Typography,
  theme,
  type MenuProps,
} from 'antd';
import { useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import { getInventoryAlerts } from '@/shared/api/inventory.api';
import { APP_NAME } from '@/shared/constants';
import { NAV_BY_ROLE, ROLE_LABELS } from '@/shared/constants/navigation';
import { Role } from '@/shared/types/enums';

const { Header, Sider, Content, Footer } = Layout;
const { Text, Title } = Typography;

export default function StaffLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = theme.useToken();

  const isPharmacist = user?.role === Role.Pharmacist;
  const { data: alertsData } = useQuery({
    queryKey: ['inventory-alerts'],
    queryFn: () => getInventoryAlerts(),
    enabled: isPharmacist,
  });
  const totalInventoryAlerts = alertsData?.summary.totalAlerts ?? 0;

  const items = useMemo<MenuProps['items']>(() => {
    if (!user) {
      return [];
    }
    return NAV_BY_ROLE[user.role].map((nav) => {
      if (isPharmacist && nav.path === '/pharmacy/inventory' && totalInventoryAlerts > 0) {
        return {
          key: nav.path,
          label: (
            <Space size={8}>
              <span>{nav.label}</span>
              <Badge count={totalInventoryAlerts} overflowCount={99} size="small" />
            </Space>
          ),
        };
      }
      return { key: nav.path, label: nav.label };
    });
  }, [user, isPharmacist, totalInventoryAlerts]);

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
      <Sider breakpoint="lg" collapsedWidth="0" theme="dark">
        <div className="app-logo">
          <MedicineBoxOutlined />
          <span>QLKB</span>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={items}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: token.colorBgContainer,
            paddingInline: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Title level={4} style={{ margin: 0 }}>
            {APP_NAME}
          </Title>
          <Space size="middle">
            {user ? <Tag color="blue">{ROLE_LABELS[user.role]}</Tag> : null}
            <Space size="small">
              <Avatar size="small">{user?.fullName.charAt(0).toUpperCase()}</Avatar>
              <Text strong>{user?.fullName}</Text>
            </Space>
            <Button icon={<LogoutOutlined />} onClick={() => void handleLogout()}>
              Đăng xuất
            </Button>
          </Space>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
        <Footer style={{ textAlign: 'center' }}>IT3180 - Đồ án Quản lý Khám Chữa Bệnh</Footer>
      </Layout>
    </Layout>
  );
}
