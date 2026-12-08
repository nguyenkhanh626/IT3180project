import { Card, Empty, Tabs } from 'antd';
import PageHeader from '@/components/PageHeader';
import ServicesTab from './ServicesTab';
import SpecialtiesTab from './SpecialtiesTab';
import UsersTab from './UsersTab';

/**
 * Quản trị hệ thống (TV1): tài khoản, chuyên khoa, dịch vụ.
 * Chừa sẵn tab "Lịch làm việc" để TV2 gắn component DoctorScheduleTab.
 */
export default function AdminPage() {
  return (
    <div>
      <PageHeader
        title="Quản trị hệ thống"
        description="Quản lý tài khoản nhân viên, danh mục chuyên khoa và bảng giá dịch vụ."
      />

      <Card>
        <Tabs
          defaultActiveKey="users"
          items={[
            { key: 'users', label: 'Tài khoản', children: <UsersTab /> },
            { key: 'specialties', label: 'Chuyên khoa', children: <SpecialtiesTab /> },
            { key: 'services', label: 'Dịch vụ', children: <ServicesTab /> },
            {
              key: 'schedules',
              label: 'Lịch làm việc',
              children: (
                <Empty
                  description="Tab lịch làm việc sẽ được TV2 hoàn thiện (DoctorScheduleTab)."
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
