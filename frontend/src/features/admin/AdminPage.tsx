import { Card, Tabs } from 'antd';
import PageHeader from '@/components/PageHeader';
import { DoctorScheduleTab } from '../doctors/DoctorScheduleTab';
import AuditLogTab from './AuditLogTab';
import ServicesTab from './ServicesTab';
import SpecialtiesTab from './SpecialtiesTab';
import UsersTab from './UsersTab';

/**
 * Quản trị hệ thống: tài khoản (TV1), chuyên khoa, dịch vụ (TV1-07),
 * lịch làm việc theo tuần của bác sĩ (TV2) và nhật ký thao tác (TV1-13).
 */
export default function AdminPage() {
  return (
    <div>
      <PageHeader
        title="Quản trị hệ thống"
        description="Quản lý tài khoản nhân viên, danh mục chuyên khoa, bảng giá dịch vụ, lịch làm việc theo tuần của bác sĩ và nhật ký thao tác trên hệ thống."
      />

      <Card>
        <Tabs
          defaultActiveKey="users"
          items={[
            { key: 'users', label: 'Tài khoản', children: <UsersTab /> },
            { key: 'specialties', label: 'Chuyên khoa', children: <SpecialtiesTab /> },
            { key: 'services', label: 'Dịch vụ', children: <ServicesTab /> },
            { key: 'schedules', label: 'Lịch làm việc', children: <DoctorScheduleTab /> },
            { key: 'audit-logs', label: 'Audit log', children: <AuditLogTab /> },
          ]}
        />
      </Card>
    </div>
  );
}
