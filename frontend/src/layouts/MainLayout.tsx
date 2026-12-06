import { DashboardOutlined, MedicineBoxOutlined } from '@ant-design/icons';
import { Layout, Menu, Typography, theme, type MenuProps } from 'antd';
import { useMemo } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { APP_NAME } from '@/shared/constants';

const { Header, Sider, Content, Footer } = Layout;
const { Title } = Typography;

const MENU_ITEMS: NonNullable<MenuProps['items']> = [
  { key: '/', icon: <DashboardOutlined />, label: 'Tổng quan' },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = theme.useToken();

  const selectedKey = useMemo(() => {
    const matched = MENU_ITEMS.filter(
      (item): item is NonNullable<typeof item> & { key: string } =>
        Boolean(item && typeof item.key === 'string' && item.key !== '/'),
    ).find((item) => location.pathname.startsWith(item.key));
    return matched?.key ?? '/';
  }, [location.pathname]);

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
          items={MENU_ITEMS}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header style={{ background: token.colorBgContainer, paddingInline: 24 }}>
          <Title level={4} style={{ margin: 0, lineHeight: '64px' }}>
            {APP_NAME}
          </Title>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
        <Footer style={{ textAlign: 'center' }}>IT3180 - Đồ án Quản lý Khám Chữa Bệnh</Footer>
      </Layout>
    </Layout>
  );
}