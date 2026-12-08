import { PrinterOutlined } from '@ant-design/icons';
import { Button, Descriptions, Divider, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import PrintLayout from '@/components/PrintLayout';
import type { PrescriptionDetail, PrescriptionDetailItem } from '@/shared/types/models';

interface PrescriptionPrintProps {
  prescription: PrescriptionDetail;
}

export function PrescriptionPrint({ prescription }: PrescriptionPrintProps) {
  const items = prescription.items ?? prescription.details ?? [];

  const columns: ColumnsType<PrescriptionDetailItem> = [
    {
      title: 'STT',
      key: 'index',
      width: 50,
      render: (_, __, idx) => idx + 1,
    },
    {
      title: 'Tên thuốc',
      dataIndex: 'medicineName',
      key: 'medicineName',
    },
    {
      title: 'ĐVT',
      dataIndex: 'unit',
      key: 'unit',
      width: 75,
      render: (unit?: string) => unit ?? '—',
    },
    {
      title: 'SL',
      dataIndex: 'quantity',
      key: 'quantity',
      align: 'right',
      width: 65,
    },
    {
      title: 'Liều dùng',
      dataIndex: 'dosage',
      key: 'dosage',
      width: 150,
      render: (dosage?: string | null) => dosage ?? '—',
    },
    {
      title: 'Hướng dẫn sử dụng',
      key: 'instruction',
      render: (_, row) => row.instruction ?? row.usageNote ?? '—',
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>
          In đơn thuốc
        </Button>
      </div>

      <PrintLayout>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <Typography.Title level={4} style={{ margin: 0 }}>
            PHÒNG KHÁM ĐA KHOA NGOẠI TRÚ
          </Typography.Title>
          <Typography.Text type="secondary">
            123 Giải Phóng, Hai Bà Trưng, Hà Nội · Hotline: 1900 1234
          </Typography.Text>
          <Typography.Title level={3} style={{ marginTop: 12, marginBottom: 4 }}>
            ĐƠN THUỐC
          </Typography.Title>
          <Typography.Text type="secondary">
            Mã đơn: {prescription.id.slice(0, 8).toUpperCase()}
          </Typography.Text>
        </div>

        <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label="Bệnh nhân">
            <strong>{prescription.patientName ?? '—'}</strong>
            {prescription.patientCode ? ` (${prescription.patientCode})` : ''}
          </Descriptions.Item>
          <Descriptions.Item label="Bác sĩ kê đơn">
            {prescription.doctorName ?? '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Ngày phát hành">
            {prescription.issuedAt ? dayjs(prescription.issuedAt).format('DD/MM/YYYY HH:mm') : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Ngày cấp phát">
            {prescription.dispensedAt
              ? dayjs(prescription.dispensedAt).format('DD/MM/YYYY HH:mm')
              : 'Chưa cấp phát'}
          </Descriptions.Item>
          {prescription.note ? (
            <Descriptions.Item label="Lời dặn bác sĩ" span={2}>
              {prescription.note}
            </Descriptions.Item>
          ) : null}
        </Descriptions>

        <Table<PrescriptionDetailItem>
          rowKey="id"
          size="small"
          bordered
          pagination={false}
          columns={columns}
          dataSource={items}
        />

        <Divider />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            textAlign: 'center',
            padding: '8px 24px 36px',
          }}
        >
          <div>
            <strong>Người nhận thuốc</strong>
            <div>
              <Typography.Text type="secondary">(Ký, ghi rõ họ tên)</Typography.Text>
            </div>
          </div>
          <div>
            <strong>Dược sĩ cấp phát</strong>
            <div>
              <Typography.Text type="secondary">(Ký, ghi rõ họ tên)</Typography.Text>
            </div>
          </div>
        </div>
      </PrintLayout>
    </div>
  );
}
