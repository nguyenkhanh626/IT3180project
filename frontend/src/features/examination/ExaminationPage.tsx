import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  ExperimentOutlined,
  EyeOutlined,
  FileTextOutlined,
  LockOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
  SaveOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App as AntdApp,
  AutoComplete,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Result,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import MoneyText from '@/components/MoneyText';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { ApiError } from '@/shared/api/client';
import type { UpdateMedicalRecordPayload } from '@/shared/api/examination.api';
import { Gender, MedicalRecordStatus, ServiceOrderStatus, ServiceType } from '@/shared/types/enums';
import type {
  FinalizeMedicalRecordResponse,
  Medicine,
  PatientHistoryItem,
  PrescriptionDetailItem,
  PrescriptionStockWarning,
  ServiceOrderItem,
} from '@/shared/types/models';
import { formatDate, formatDateTime } from '@/shared/utils/format';
import {
  useCancelServiceOrderMutation,
  useClinicalServicesQuery,
  useCreateServiceOrdersMutation,
  useFinalizeMedicalRecordMutation,
  useIcd10SearchQuery,
  useMedicalRecordQuery,
  useMedicinesSearchQuery,
  usePatientHistoryForDoctorQuery,
  useUpdateMedicalRecordMutation,
  useUpdateServiceOrderResultMutation,
  useUpsertPrescriptionMutation,
} from './useExamination';

interface EditablePrescriptionRow {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  unitPrice: number;
  availableStock?: number;
  quantity: number;
  dosage: string;
  frequency: string;
  durationDays: number | null;
  instruction: string;
}

interface RecordFormValues {
  temperatureC?: number | null;
  heartRate?: number | null;
  bloodPressure?: string | null;
  respiratoryRate?: number | null;
  spo2?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  symptoms?: string | null;
  medicalHistory?: string | null;
  icd10Code?: string | null;
  diagnosisNote?: string | null;
  conclusion?: string | null;
}

function calcAge(dob?: string | null): number | null {
  if (!dob) return null;
  const birth = dayjs(dob);
  if (!birth.isValid()) return null;
  return dayjs().diff(birth, 'year');
}

function formatGender(gender?: string | null): string {
  if (gender === Gender.Male) return 'Nam';
  if (gender === Gender.Female) return 'Nữ';
  if (gender === Gender.Other) return 'Khác';
  return '—';
}

function computeClientBmi(weightKg?: number | null, heightCm?: number | null): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

function getBmiCategory(bmi: number | null): { label: string; color: string } | null {
  if (bmi === null) return null;
  if (bmi < 18.5) return { label: 'Thiếu cân', color: 'gold' };
  if (bmi < 25) return { label: 'Bình thường', color: 'green' };
  if (bmi < 30) return { label: 'Thừa cân', color: 'orange' };
  return { label: 'Béo phì', color: 'red' };
}

function isInsuranceValid(expiry?: string | null): boolean {
  if (!expiry) return false;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(),
  );
  return expiry.slice(0, 10) >= today;
}

export function ExaminationPage() {
  const { recordId } = useParams<{ recordId?: string }>();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm<RecordFormValues>();

  const [icdSearchInput, setIcdSearchInput] = useState('');
  const [icdDebounced, setIcdDebounced] = useState('');
  const [medSearchInput, setMedSearchInput] = useState('');
  const [medDebounced, setMedDebounced] = useState('');

  const [prescriptionRows, setPrescriptionRows] = useState<EditablePrescriptionRow[]>([]);
  const [prescriptionNote, setPrescriptionNote] = useState('');
  const [stockWarnings, setStockWarnings] = useState<PrescriptionStockWarning[]>([]);
  const [finalizedInvoice, setFinalizedInvoice] = useState<
    FinalizeMedicalRecordResponse['invoice'] | null
  >(null);
  const [historyDrawerRecordId, setHistoryDrawerRecordId] = useState<string | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [resultModalOrder, setResultModalOrder] = useState<ServiceOrderItem | null>(null);
  const [resultTextInput, setResultTextInput] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setIcdDebounced(icdSearchInput), 300);
    return () => window.clearTimeout(timer);
  }, [icdSearchInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => setMedDebounced(medSearchInput), 300);
    return () => window.clearTimeout(timer);
  }, [medSearchInput]);

  const recordQuery = useMedicalRecordQuery(recordId);
  const record = recordQuery.data;
  const isFinalized = record?.status === MedicalRecordStatus.Finalized;

  const historyQuery = usePatientHistoryForDoctorQuery(record?.patientId);
  const historyDetailQuery = useMedicalRecordQuery(historyDrawerRecordId);
  const icdSearchQuery = useIcd10SearchQuery(icdDebounced);
  const medicinesSearchQuery = useMedicinesSearchQuery(medDebounced);
  const clinicalServicesQuery = useClinicalServicesQuery();

  const updateRecordMutation = useUpdateMedicalRecordMutation();
  const upsertPrescriptionMutation = useUpsertPrescriptionMutation();
  const finalizeMutation = useFinalizeMedicalRecordMutation();
  const createServiceOrdersMutation = useCreateServiceOrdersMutation();
  const updateServiceOrderResultMutation = useUpdateServiceOrderResultMutation();
  const cancelServiceOrderMutation = useCancelServiceOrderMutation();

  useEffect(() => {
    if (!record) return;
    form.setFieldsValue({
      temperatureC: record.temperatureC ?? record.temperature ?? null,
      heartRate: record.heartRate ?? null,
      bloodPressure:
        record.bloodPressure ??
        (record.systolicBp && record.diastolicBp
          ? `${record.systolicBp}/${record.diastolicBp}`
          : null),
      respiratoryRate: record.respiratoryRate ?? null,
      spo2: record.spo2 ?? null,
      heightCm: record.heightCm ?? record.height ?? null,
      weightKg: record.weightKg ?? record.weight ?? null,
      symptoms: record.symptoms ?? '',
      medicalHistory: record.medicalHistory ?? '',
      icd10Code: record.icd10Code ?? undefined,
      diagnosisNote: record.diagnosisNote ?? '',
      conclusion: record.conclusion ?? '',
    });

    const existingItems = record.prescription?.items ?? record.prescription?.details ?? [];
    setPrescriptionRows(
      existingItems.map((item) => ({
        medicineId: item.medicineId,
        medicineCode: item.medicineCode ?? '',
        medicineName: item.medicineName,
        unit: item.unit ?? '',
        unitPrice: item.unitPrice ?? 0,
        availableStock: item.availableStock,
        quantity: item.quantity,
        dosage: item.dosage ?? '',
        frequency: item.frequency ?? '',
        durationDays: item.durationDays ?? null,
        instruction: item.instruction ?? item.usageNote ?? '',
      })),
    );
    setPrescriptionNote(record.prescription?.note ?? '');
  }, [record, form]);

  const watchedHeight = Form.useWatch('heightCm', form);
  const watchedWeight = Form.useWatch('weightKg', form);
  const liveBmi = useMemo(
    () => computeClientBmi(watchedWeight, watchedHeight),
    [watchedWeight, watchedHeight],
  );
  const bmiCategory = getBmiCategory(liveBmi);

  const icdOptions = useMemo(() => {
    const map = new Map<string, string>();
    if (record?.icd10Code) {
      map.set(
        record.icd10Code,
        record.icd10Name ? `${record.icd10Code} - ${record.icd10Name}` : record.icd10Code,
      );
    }
    for (const item of icdSearchQuery.data ?? []) {
      map.set(item.code, `${item.code} - ${item.nameVi}`);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [record?.icd10Code, record?.icd10Name, icdSearchQuery.data]);

  const medicinesList = useMemo(
    () => medicinesSearchQuery.data?.data ?? [],
    [medicinesSearchQuery.data],
  );
  const medicineById = useMemo(
    () => new Map<string, Medicine>(medicinesList.map((m) => [m.id, m])),
    [medicinesList],
  );

  const medicineAutoCompleteOptions = useMemo(() => {
    return medicinesList.map((med) => ({
      value: med.id,
      label: (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <strong>{med.name}</strong>{' '}
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              ({med.code} · {med.unit})
            </Typography.Text>
            {med.activeIngredient ? (
              <div style={{ fontSize: 12, color: '#8c8c8c' }}>{med.activeIngredient}</div>
            ) : null}
          </div>
          <Space size={8}>
            <MoneyText value={med.price} />
            <Tag color={med.availableStock > 0 ? 'green' : 'red'}>
              Tồn: {med.availableStock} {med.unit}
            </Tag>
          </Space>
        </div>
      ),
    }));
  }, [medicinesList]);

  const lowStockRows = useMemo(
    () =>
      prescriptionRows.filter(
        (row) => row.availableStock !== undefined && row.availableStock < row.quantity,
      ),
    [prescriptionRows],
  );

  const prescriptionTotal = useMemo(
    () => prescriptionRows.reduce((sum, row) => sum + row.unitPrice * row.quantity, 0),
    [prescriptionRows],
  );

  if (!recordId) {
    return (
      <Result
        icon={<MedicineBoxOutlined />}
        title="Chưa chọn phiếu khám"
        subTitle="Vui lòng chọn bệnh nhân từ Danh sách chờ khám để bắt đầu hoặc tiếp tục khám."
        extra={
          <Button type="primary" onClick={() => navigate('/doctor/queue')}>
            Mở Danh sách chờ khám
          </Button>
        }
      />
    );
  }

  if (recordQuery.isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (recordQuery.isError || !record) {
    const err = recordQuery.error instanceof ApiError ? recordQuery.error : null;
    if (err?.status === 403) {
      return (
        <Result
          status="403"
          title="403 - Không có quyền truy cập"
          subTitle={err.message}
          extra={
            <Button type="primary" onClick={() => navigate('/doctor/queue')}>
              Quay lại danh sách chờ
            </Button>
          }
        />
      );
    }
    return (
      <Result
        status="error"
        title="Không tải được phiếu khám"
        subTitle={err?.message ?? 'Đã xảy ra lỗi khi tải dữ liệu bệnh án.'}
        extra={
          <Button type="primary" onClick={() => navigate('/doctor/queue')}>
            Quay lại danh sách chờ
          </Button>
        }
      />
    );
  }

  const handleSelectMedicine = (medicineId: string) => {
    const med = medicineById.get(medicineId);
    setMedSearchInput('');
    if (!med) return;

    if (prescriptionRows.some((r) => r.medicineId === med.id)) {
      message.warning(`Thuốc "${med.name}" đã có trong đơn.`);
      return;
    }

    setPrescriptionRows((prev) => [
      ...prev,
      {
        medicineId: med.id,
        medicineCode: med.code,
        medicineName: med.name,
        unit: med.unit,
        unitPrice: med.price,
        availableStock: med.availableStock,
        quantity: 1,
        dosage: '',
        frequency: '',
        durationDays: 5,
        instruction: '',
      },
    ]);
  };

  const updatePrescriptionRow = <K extends keyof EditablePrescriptionRow>(
    medicineId: string,
    field: K,
    value: EditablePrescriptionRow[K],
  ) => {
    setPrescriptionRows((prev) =>
      prev.map((row) => (row.medicineId === medicineId ? { ...row, [field]: value } : row)),
    );
  };

  const removePrescriptionRow = (medicineId: string) => {
    setPrescriptionRows((prev) => prev.filter((row) => row.medicineId !== medicineId));
  };

  const buildUpdatePayload = (values: RecordFormValues): UpdateMedicalRecordPayload => ({
    temperatureC: values.temperatureC ?? null,
    heartRate: values.heartRate ?? null,
    bloodPressure: values.bloodPressure?.trim() || null,
    respiratoryRate: values.respiratoryRate ?? null,
    spo2: values.spo2 ?? null,
    heightCm: values.heightCm ?? null,
    weightKg: values.weightKg ?? null,
    symptoms: values.symptoms?.trim() || null,
    medicalHistory: values.medicalHistory?.trim() || null,
    icd10Code: values.icd10Code ?? null,
    diagnosisNote: values.diagnosisNote?.trim() || null,
    conclusion: values.conclusion?.trim() || null,
  });

  const saveDraftInternal = async (showSuccessToast: boolean): Promise<boolean> => {
    try {
      const values = await form.validateFields();
      await updateRecordMutation.mutateAsync({
        id: record.id,
        payload: buildUpdatePayload(values),
      });

      if (prescriptionRows.length > 0 || record.prescription) {
        const presRes = await upsertPrescriptionMutation.mutateAsync({
          medicalRecordId: record.id,
          payload: {
            note: prescriptionNote.trim() || null,
            items: prescriptionRows.map((row) => ({
              medicineId: row.medicineId,
              quantity: row.quantity,
              dosage: row.dosage.trim() || null,
              frequency: row.frequency.trim() || null,
              durationDays: row.durationDays,
              instruction: row.instruction.trim() || null,
            })),
          },
        });
        setStockWarnings(presRes.warnings);
        if (presRes.warnings.length > 0 && showSuccessToast) {
          message.warning(
            `Đã lưu nháp nhưng có ${presRes.warnings.length} thuốc không đủ tồn kho khả dụng.`,
          );
          return true;
        }
      }

      if (showSuccessToast) {
        message.success('Đã lưu nháp bệnh án và đơn thuốc.');
      }
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        message.error(err.message);
      } else if (err && typeof err === 'object' && 'errorFields' in err) {
        message.error('Vui lòng kiểm tra lại các giá trị sinh hiệu chưa hợp lệ.');
      } else {
        message.error('Lưu nháp thất bại.');
      }
      return false;
    }
  };

  const handleFinalizeClick = () => {
    const icd10Code = form.getFieldValue('icd10Code') as string | undefined;
    if (!icd10Code) {
      message.error('Vui lòng chọn mã chẩn đoán ICD-10 trước khi chốt bệnh án.');
      return;
    }

    const pendingOrders = (record.serviceOrders ?? []).filter(
      (order) => order.status === ServiceOrderStatus.Ordered,
    );
    if (pendingOrders.length > 0) {
      message.error(
        `Còn ${pendingOrders.length} chỉ định cận lâm sàng chưa có kết quả. Vui lòng nhập kết quả hoặc hủy trước khi chốt bệnh án.`,
      );
      return;
    }

    Modal.confirm({
      title: 'Xác nhận chốt bệnh án',
      icon: <CheckCircleOutlined style={{ color: '#52c41a' }} />,
      okText: 'Chốt bệnh án',
      cancelText: 'Hủy',
      content: (
        <div>
          <p>Sau khi chốt bệnh án, hệ thống sẽ thực hiện đồng thời:</p>
          <ul style={{ paddingLeft: 20, marginBottom: 8 }}>
            <li>Khóa bệnh án sang chế độ chỉ đọc (không thể chỉnh sửa thêm).</li>
            <li>
              {prescriptionRows.length > 0
                ? `Phát hành đơn thuốc gồm ${prescriptionRows.length} loại thuốc.`
                : 'Không có đơn thuốc (đơn nháp rỗng sẽ được xóa).'}
            </li>
            <li>Hoàn tất lịch hẹn và tự động sinh hóa đơn viện phí.</li>
          </ul>
          {lowStockRows.length > 0 ? (
            <Alert
              type="warning"
              showIcon
              message={`Lưu ý: có ${lowStockRows.length} loại thuốc vượt tồn kho hiện tại.`}
            />
          ) : null}
        </div>
      ),
      onOk: async () => {
        const saved = await saveDraftInternal(false);
        if (!saved) return;
        try {
          const result = await finalizeMutation.mutateAsync(record.id);
          setFinalizedInvoice(result.invoice);
          message.success(
            `Đã chốt bệnh án thành công! Hóa đơn ${result.invoice.invoiceCode} đã được tạo.`,
          );
        } catch (err) {
          message.error(err instanceof ApiError ? err.message : 'Chốt bệnh án thất bại.');
        }
      },
    });
  };

  const saving = updateRecordMutation.isPending || upsertPrescriptionMutation.isPending;
  const finalizing = finalizeMutation.isPending;
  const patient = record.patient;
  const patientAge = calcAge(patient?.dob);
  const bhytValid = isInsuranceValid(patient?.insuranceExpiry);

  const serviceOrders = record.serviceOrders ?? [];
  const pendingServiceOrderCount = serviceOrders.filter(
    (order) => order.status === ServiceOrderStatus.Ordered,
  ).length;
  const completedServiceOrdersTotal = serviceOrders
    .filter((order) => order.status === ServiceOrderStatus.Completed)
    .reduce((sum, order) => sum + order.unitPrice, 0);

  const handleOrderClinicalServices = async () => {
    if (selectedServiceIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất một dịch vụ cận lâm sàng.');
      return;
    }
    try {
      await createServiceOrdersMutation.mutateAsync({
        medicalRecordId: record.id,
        serviceIds: selectedServiceIds,
      });
      setSelectedServiceIds([]);
      message.success('Đã tạo chỉ định cận lâm sàng.');
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Chỉ định cận lâm sàng thất bại.');
    }
  };

  const handleSubmitServiceOrderResult = async () => {
    if (!resultModalOrder) return;
    if (!resultTextInput.trim()) {
      message.warning('Vui lòng nhập nội dung kết quả cận lâm sàng.');
      return;
    }
    try {
      await updateServiceOrderResultMutation.mutateAsync({
        medicalRecordId: record.id,
        serviceOrderId: resultModalOrder.id,
        resultText: resultTextInput.trim(),
      });
      setResultModalOrder(null);
      setResultTextInput('');
      message.success('Đã lưu kết quả cận lâm sàng.');
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Lưu kết quả cận lâm sàng thất bại.');
    }
  };

  const handleCancelServiceOrder = async (orderId: string) => {
    try {
      await cancelServiceOrderMutation.mutateAsync({
        medicalRecordId: record.id,
        serviceOrderId: orderId,
      });
      message.success('Đã hủy chỉ định cận lâm sàng.');
    } catch (err) {
      message.error(err instanceof ApiError ? err.message : 'Hủy chỉ định thất bại.');
    }
  };

  const serviceOrderColumns: ColumnsType<ServiceOrderItem> = [
    {
      title: 'Dịch vụ',
      key: 'service',
      width: 240,
      render: (_, row) => (
        <div>
          <Typography.Text strong>{row.serviceName ?? '—'}</Typography.Text>
          {row.serviceCode ? (
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {row.serviceCode}
              </Typography.Text>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Loại',
      dataIndex: 'serviceType',
      key: 'serviceType',
      width: 130,
      render: (type: ServiceType | null) =>
        type === ServiceType.Lab ? (
          <Tag color="purple">Xét nghiệm</Tag>
        ) : type === ServiceType.Imaging ? (
          <Tag color="cyan">CĐHA</Tag>
        ) : (
          '—'
        ),
    },
    {
      title: 'Đơn giá',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 120,
      align: 'right',
      render: (price: number) => <MoneyText value={price} />,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: ServiceOrderStatus) => <StatusTag status={status} />,
    },
    {
      title: 'Kết quả',
      key: 'resultText',
      render: (_, row) =>
        row.resultText ? (
          <div>
            <div>{row.resultText}</div>
            {row.performedAt ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Thực hiện: {formatDateTime(row.performedAt)}
              </Typography.Text>
            ) : null}
          </div>
        ) : (
          <Typography.Text type="secondary">—</Typography.Text>
        ),
    },
    ...(isFinalized
      ? []
      : [
          {
            title: 'Thao tác',
            key: 'actions',
            width: 195,
            align: 'right' as const,
            render: (_: unknown, row: ServiceOrderItem) =>
              row.status === ServiceOrderStatus.Ordered ? (
                <Space size={6}>
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<FileTextOutlined />}
                    onClick={() => {
                      setResultModalOrder(row);
                      setResultTextInput(row.resultText ?? '');
                    }}
                  >
                    Nhập KQ
                  </Button>
                  <Popconfirm
                    title="Hủy chỉ định cận lâm sàng này?"
                    okText="Hủy chỉ định"
                    cancelText="Đóng"
                    onConfirm={() => void handleCancelServiceOrder(row.id)}
                  >
                    <Button
                      size="small"
                      danger
                      icon={<CloseCircleOutlined />}
                      loading={cancelServiceOrderMutation.isPending}
                    >
                      Hủy
                    </Button>
                  </Popconfirm>
                </Space>
              ) : (
                '—'
              ),
          },
        ]),
  ];

  const prescriptionColumns: ColumnsType<EditablePrescriptionRow> = [
    {
      title: 'Thuốc',
      key: 'medicine',
      width: 240,
      render: (_, row) => {
        const isShort = row.availableStock !== undefined && row.availableStock < row.quantity;
        return (
          <div>
            <Typography.Text strong style={{ color: isShort ? '#cf1322' : undefined }}>
              {row.medicineName}
            </Typography.Text>
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {row.medicineCode} · ĐVT: {row.unit}
              </Typography.Text>
            </div>
            {isShort ? (
              <Tag color="red" icon={<WarningOutlined />} style={{ marginTop: 4 }}>
                Thiếu hàng (tồn: {row.availableStock})
              </Tag>
            ) : row.availableStock !== undefined ? (
              <Tag color="green" style={{ marginTop: 4 }}>
                Tồn: {row.availableStock}
              </Tag>
            ) : null}
          </div>
        );
      },
    },
    {
      title: 'SL',
      key: 'quantity',
      width: 95,
      render: (_, row) => (
        <InputNumber
          min={1}
          precision={0}
          value={row.quantity}
          disabled={isFinalized}
          style={{ width: 80 }}
          onChange={(val) => updatePrescriptionRow(row.medicineId, 'quantity', val ?? 1)}
        />
      ),
    },
    {
      title: 'Liều dùng',
      key: 'dosage',
      width: 140,
      render: (_, row) => (
        <Input
          placeholder="1 viên/lần"
          value={row.dosage}
          disabled={isFinalized}
          onChange={(e) => updatePrescriptionRow(row.medicineId, 'dosage', e.target.value)}
        />
      ),
    },
    {
      title: 'Tần suất',
      key: 'frequency',
      width: 135,
      render: (_, row) => (
        <Input
          placeholder="Ngày 2 lần"
          value={row.frequency}
          disabled={isFinalized}
          onChange={(e) => updatePrescriptionRow(row.medicineId, 'frequency', e.target.value)}
        />
      ),
    },
    {
      title: 'Số ngày',
      key: 'durationDays',
      width: 95,
      render: (_, row) => (
        <InputNumber
          min={1}
          precision={0}
          placeholder="5"
          value={row.durationDays}
          disabled={isFinalized}
          style={{ width: 75 }}
          onChange={(val) => updatePrescriptionRow(row.medicineId, 'durationDays', val ?? null)}
        />
      ),
    },
    {
      title: 'Hướng dẫn',
      key: 'instruction',
      render: (_, row) => (
        <Input
          placeholder="Uống sau ăn"
          value={row.instruction}
          disabled={isFinalized}
          onChange={(e) => updatePrescriptionRow(row.medicineId, 'instruction', e.target.value)}
        />
      ),
    },
    {
      title: 'Đơn giá',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 110,
      align: 'right',
      render: (price: number) => <MoneyText value={price} />,
    },
    {
      title: 'Thành tiền',
      key: 'lineTotal',
      width: 120,
      align: 'right',
      render: (_, row) => <MoneyText value={row.unitPrice * row.quantity} strong />,
    },
    ...(isFinalized
      ? []
      : [
          {
            title: '',
            key: 'remove',
            width: 48,
            render: (_: unknown, row: EditablePrescriptionRow) => (
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                onClick={() => removePrescriptionRow(row.medicineId)}
              />
            ),
          },
        ]),
  ];

  const historyColumns: ColumnsType<PatientHistoryItem> = [
    {
      title: 'Ngày khám',
      dataIndex: 'appointmentDate',
      key: 'appointmentDate',
      width: 120,
      render: (val: string) => formatDate(val),
    },
    {
      title: 'Bác sĩ / Chuyên khoa',
      key: 'doctor',
      render: (_, row) => (
        <div>
          <Typography.Text strong>{row.doctorName}</Typography.Text>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {row.specialtyName}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Chẩn đoán ICD-10',
      key: 'icd',
      render: (_, row) =>
        row.icd10Code ? (
          <Tag color="blue">
            {row.icd10Code}
            {row.icd10Name ? ` - ${row.icd10Name}` : ''}
          </Tag>
        ) : (
          '—'
        ),
    },
    {
      title: 'Kết luận',
      dataIndex: 'conclusion',
      key: 'conclusion',
      render: (val: string | null) => val || '—',
    },
    {
      title: 'Thao tác',
      key: 'view',
      width: 145,
      render: (_, row) =>
        row.medicalRecordId ? (
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => setHistoryDrawerRecordId(row.medicalRecordId)}
          >
            Xem bệnh án
          </Button>
        ) : (
          '—'
        ),
    },
  ];

  const historyDetail = historyDetailQuery.data;
  const historyDetailItems: PrescriptionDetailItem[] =
    historyDetail?.prescription?.items ?? historyDetail?.prescription?.details ?? [];

  return (
    <div>
      <PageHeader
        title="Phiếu khám bệnh"
        description={
          record.finalizedAt
            ? `Đã chốt bệnh án lúc ${formatDateTime(record.finalizedAt)}`
            : 'Nhập sinh hiệu, chẩn đoán ICD-10 và kê đơn thuốc cho lượt khám'
        }
        extra={
          <Space wrap>
            <StatusTag status={record.status} />
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/doctor/queue')}>
              Danh sách chờ
            </Button>
            {!isFinalized ? (
              <>
                <Button
                  icon={<SaveOutlined />}
                  loading={saving}
                  disabled={finalizing}
                  onClick={() => void saveDraftInternal(true)}
                >
                  Lưu nháp
                </Button>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  loading={finalizing}
                  disabled={saving}
                  onClick={handleFinalizeClick}
                >
                  Chốt bệnh án
                </Button>
              </>
            ) : (
              <Tag
                color="green"
                icon={<LockOutlined />}
                style={{ fontSize: 13, padding: '4px 10px' }}
              >
                Bệnh án đã khóa (chỉ đọc)
              </Tag>
            )}
          </Space>
        }
      />

      {isFinalized ? (
        <Alert
          type="success"
          showIcon
          icon={<LockOutlined />}
          style={{ marginBottom: 16 }}
          message="Bệnh án đã được chốt và khóa (BR-08)"
          description={
            finalizedInvoice ? (
              <span>
                Hóa đơn <strong>{finalizedInvoice.invoiceCode}</strong> đã được tạo tự động (tổng
                thanh toán: <MoneyText value={finalizedInvoice.totalAmount} strong />
                ). Toàn bộ phiếu khám đã chuyển sang chế độ chỉ đọc.
              </span>
            ) : (
              'Toàn bộ phiếu khám đang ở chế độ chỉ đọc, mọi thao tác chỉnh sửa đều bị chặn.'
            )
          }
        />
      ) : null}

      {/* Thanh thông tin bệnh nhân (tuổi, giới, BHYT, dị ứng tô đỏ) */}
      <Card size="small" style={{ marginBottom: 16 }}>
        {patient ? (
          <Space direction="vertical" size="small" style={{ width: '100%' }}>
            <Descriptions size="small" column={{ xs: 1, sm: 2, md: 4 }}>
              <Descriptions.Item label="Bệnh nhân">
                <Typography.Text strong>{patient.fullName}</Typography.Text>{' '}
                <Typography.Text code>{patient.patientCode}</Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label="Tuổi / Giới tính">
                {patientAge !== null ? `${patientAge} tuổi` : '—'} · {formatGender(patient.gender)}
              </Descriptions.Item>
              <Descriptions.Item label="SĐT / Nhóm máu">
                {patient.phone || '—'} · Nhóm máu: {patient.bloodType || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="BHYT">
                {patient.insuranceCode ? (
                  <Space size={4} wrap>
                    <Tag color={bhytValid ? 'green' : 'default'}>
                      {patient.insuranceCode} ({patient.insuranceRate}%)
                    </Tag>
                    {patient.insuranceExpiry ? (
                      <Typography.Text type={bhytValid ? 'secondary' : 'danger'}>
                        HSD: {formatDate(patient.insuranceExpiry)}
                        {!bhytValid ? ' (Hết hạn)' : ''}
                      </Typography.Text>
                    ) : null}
                  </Space>
                ) : (
                  <Tag>Không có BHYT</Tag>
                )}
              </Descriptions.Item>
            </Descriptions>

            {patient.allergyNote ? (
              <Alert
                type="error"
                showIcon
                icon={<WarningOutlined />}
                message={
                  <Typography.Text strong style={{ color: '#cf1322' }}>
                    CẢNH BÁO DỊ ỨNG: {patient.allergyNote}
                  </Typography.Text>
                }
              />
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Tiền sử dị ứng: Không ghi nhận
              </Typography.Text>
            )}
          </Space>
        ) : (
          <Typography.Text type="secondary">Không có thông tin hồ sơ bệnh nhân.</Typography.Text>
        )}
      </Card>

      <Card>
        <Form form={form} layout="vertical" disabled={isFinalized}>
          <Tabs
            defaultActiveKey="vitals"
            items={[
              {
                key: 'vitals',
                label: 'Sinh hiệu',
                children: (
                  <Row gutter={[16, 8]}>
                    <Col xs={24} sm={12} md={6}>
                      <Form.Item
                        label="Nhiệt độ (°C)"
                        name="temperatureC"
                        rules={[
                          {
                            type: 'number',
                            min: 34,
                            max: 43,
                            message: 'Nhiệt độ từ 34 đến 43 °C',
                          },
                        ]}
                      >
                        <InputNumber
                          step={0.1}
                          min={34}
                          max={43}
                          placeholder="36.8"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Form.Item
                        label="Nhịp tim (lần/phút)"
                        name="heartRate"
                        rules={[
                          {
                            type: 'number',
                            min: 30,
                            max: 220,
                            message: 'Nhịp tim từ 30 đến 220',
                          },
                        ]}
                      >
                        <InputNumber
                          precision={0}
                          min={30}
                          max={220}
                          placeholder="78"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Form.Item
                        label="Huyết áp (mmHg)"
                        name="bloodPressure"
                        rules={[
                          {
                            pattern: /^\d{2,3}\/\d{2,3}$/,
                            message: 'Định dạng đúng ví dụ: 120/80',
                          },
                        ]}
                      >
                        <Input placeholder="120/80" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Form.Item
                        label="SpO2 (%)"
                        name="spo2"
                        rules={[
                          { type: 'number', min: 50, max: 100, message: 'SpO2 từ 50 đến 100%' },
                        ]}
                      >
                        <InputNumber
                          precision={0}
                          min={50}
                          max={100}
                          placeholder="98"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>

                    <Col xs={24} sm={12} md={6}>
                      <Form.Item
                        label="Chiều cao (cm)"
                        name="heightCm"
                        rules={[
                          {
                            type: 'number',
                            min: 30,
                            max: 250,
                            message: 'Chiều cao từ 30 đến 250 cm',
                          },
                        ]}
                      >
                        <InputNumber
                          step={0.5}
                          min={30}
                          max={250}
                          placeholder="170"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Form.Item
                        label="Cân nặng (kg)"
                        name="weightKg"
                        rules={[
                          {
                            type: 'number',
                            min: 1,
                            max: 300,
                            message: 'Cân nặng từ 1 đến 300 kg',
                          },
                        ]}
                      >
                        <InputNumber
                          step={0.1}
                          min={1}
                          max={300}
                          placeholder="65"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Form.Item
                        label="Nhịp thở (lần/phút)"
                        name="respiratoryRate"
                        rules={[
                          {
                            type: 'number',
                            min: 5,
                            max: 80,
                            message: 'Nhịp thở từ 5 đến 80',
                          },
                        ]}
                      >
                        <InputNumber
                          precision={0}
                          min={5}
                          max={80}
                          placeholder="18"
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card size="small" style={{ background: '#fafafa' }}>
                        <Statistic
                          title="BMI (tự tính · BR-09)"
                          value={liveBmi ?? '—'}
                          suffix={
                            bmiCategory ? (
                              <Tag color={bmiCategory.color} style={{ marginLeft: 8 }}>
                                {bmiCategory.label}
                              </Tag>
                            ) : null
                          }
                        />
                      </Card>
                    </Col>
                  </Row>
                ),
              },
              {
                key: 'diagnosis',
                label: 'Chẩn đoán',
                children: (
                  <Row gutter={[16, 8]}>
                    <Col xs={24} md={12}>
                      <Form.Item label="Triệu chứng lâm sàng" name="symptoms">
                        <Input.TextArea rows={3} placeholder="Mô tả triệu chứng bệnh nhân..." />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item label="Bệnh sử / Tiền sử" name="medicalHistory">
                        <Input.TextArea
                          rows={3}
                          placeholder="Diễn biến bệnh, tiền sử điều trị..."
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Mã bệnh ICD-10 (bắt buộc khi chốt bệnh án)"
                        name="icd10Code"
                      >
                        <Select
                          showSearch
                          allowClear
                          filterOption={false}
                          placeholder="Gõ mã hoặc tên bệnh (vd: J06, cảm cúm, tăng huyết áp)..."
                          onSearch={(val) => setIcdSearchInput(val)}
                          loading={icdSearchQuery.isFetching}
                          options={icdOptions}
                          notFoundContent={
                            icdSearchQuery.isFetching ? (
                              <Spin size="small" />
                            ) : (
                              'Nhập từ khóa để tìm mã ICD-10'
                            )
                          }
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item label="Ghi chú chẩn đoán" name="diagnosisNote">
                        <Input.TextArea rows={2} placeholder="Chẩn đoán chi tiết..." />
                      </Form.Item>
                    </Col>
                    <Col xs={24}>
                      <Form.Item label="Kết luận & dặn dò" name="conclusion">
                        <Input.TextArea
                          rows={3}
                          placeholder="Hướng điều trị, lịch tái khám, dặn dò chế độ sinh hoạt..."
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                ),
              },
              {
                key: 'prescription',
                label: `Kê đơn (${prescriptionRows.length})`,
                children: (
                  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                    {!isFinalized ? (
                      <div>
                        <Typography.Text strong style={{ display: 'block', marginBottom: 6 }}>
                          Thêm thuốc vào đơn (tìm theo tên, mã thuốc hoặc hoạt chất)
                        </Typography.Text>
                        <AutoComplete
                          style={{ width: '100%', maxWidth: 640 }}
                          value={medSearchInput}
                          options={medicineAutoCompleteOptions}
                          onSearch={(val) => setMedSearchInput(val)}
                          onSelect={(val) => handleSelectMedicine(String(val))}
                          placeholder="Nhập tên thuốc để tìm kèm tồn kho..."
                          notFoundContent={
                            medicinesSearchQuery.isFetching ? (
                              <Spin size="small" />
                            ) : (
                              'Không tìm thấy thuốc phù hợp'
                            )
                          }
                        />
                      </div>
                    ) : null}

                    {lowStockRows.length > 0 || stockWarnings.length > 0 ? (
                      <Alert
                        type="error"
                        showIcon
                        icon={<WarningOutlined />}
                        message="Cảnh báo tồn kho không đủ"
                        description="Các dòng tô đỏ vượt quá số lượng tồn kho khả dụng hiện tại. Bạn vẫn có thể lưu nháp đơn thuốc, nhưng dược sĩ sẽ cần bổ sung kho trước khi cấp phát."
                      />
                    ) : null}

                    <Table<EditablePrescriptionRow>
                      rowKey="medicineId"
                      size="small"
                      pagination={false}
                      columns={prescriptionColumns}
                      dataSource={prescriptionRows}
                      scroll={{ x: 960 }}
                      onRow={(row) => {
                        const isShort =
                          row.availableStock !== undefined && row.availableStock < row.quantity;
                        return {
                          style: isShort ? { backgroundColor: '#fff1f0' } : undefined,
                        };
                      }}
                      locale={{
                        emptyText: <Empty description="Chưa có thuốc nào trong đơn" />,
                      }}
                    />

                    <Row gutter={16} align="middle">
                      <Col xs={24} md={16}>
                        <Typography.Text style={{ display: 'block', marginBottom: 4 }}>
                          Lời dặn chung trên đơn thuốc
                        </Typography.Text>
                        <Input.TextArea
                          rows={2}
                          value={prescriptionNote}
                          disabled={isFinalized}
                          placeholder="Ví dụ: Uống đủ liệu trình, tái khám sau 5 ngày nếu không đỡ..."
                          onChange={(e) => setPrescriptionNote(e.target.value)}
                        />
                      </Col>
                      <Col xs={24} md={8} style={{ textAlign: 'right' }}>
                        <Typography.Text type="secondary">Tổng tiền thuốc ước tính</Typography.Text>
                        <div style={{ fontSize: 20, fontWeight: 600, color: '#1677ff' }}>
                          <MoneyText value={prescriptionTotal} strong />
                        </div>
                      </Col>
                    </Row>
                  </Space>
                ),
              },
              {
                key: 'service-orders',
                label: (
                  <span>
                    <ExperimentOutlined /> Cận lâm sàng ({serviceOrders.length})
                  </span>
                ),
                children: (
                  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                    {!isFinalized ? (
                      <Row gutter={[12, 8]} align="middle">
                        <Col xs={24} md={18}>
                          <Select
                            mode="multiple"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: '100%' }}
                            placeholder="Chọn dịch vụ xét nghiệm hoặc chẩn đoán hình ảnh để chỉ định..."
                            loading={clinicalServicesQuery.isLoading}
                            value={selectedServiceIds}
                            onChange={(vals) => setSelectedServiceIds(vals)}
                            options={(clinicalServicesQuery.data ?? []).map((svc) => ({
                              value: svc.id,
                              label: `${svc.code} - ${svc.name} (${svc.type === ServiceType.Lab ? 'Xét nghiệm' : 'CĐHA'} · ${svc.price.toLocaleString('vi-VN')} ₫)`,
                            }))}
                          />
                        </Col>
                        <Col xs={24} md={6}>
                          <Button
                            type="primary"
                            icon={<PlusOutlined />}
                            block
                            loading={createServiceOrdersMutation.isPending}
                            disabled={selectedServiceIds.length === 0}
                            onClick={() => void handleOrderClinicalServices()}
                          >
                            Chỉ định CLS
                          </Button>
                        </Col>
                      </Row>
                    ) : null}

                    {pendingServiceOrderCount > 0 ? (
                      <Alert
                        type="warning"
                        showIcon
                        message={`Còn ${pendingServiceOrderCount} chỉ định cận lâm sàng đang chờ kết quả.`}
                        description="Tất cả chỉ định cận lâm sàng cần được nhập kết quả (completed) hoặc hủy (cancelled) trước khi chốt bệnh án. Các dịch vụ hoàn thành sẽ tự động cộng vào hóa đơn."
                      />
                    ) : null}

                    <Table<ServiceOrderItem>
                      rowKey="id"
                      size="small"
                      pagination={false}
                      columns={serviceOrderColumns}
                      dataSource={serviceOrders}
                      scroll={{ x: 820 }}
                      locale={{
                        emptyText: <Empty description="Chưa có chỉ định cận lâm sàng nào" />,
                      }}
                    />

                    <div style={{ textAlign: 'right' }}>
                      <Typography.Text type="secondary">
                        Tổng tiền CLS đã hoàn thành (sẽ vào hóa đơn):{' '}
                      </Typography.Text>
                      <MoneyText value={completedServiceOrdersTotal} strong />
                    </div>
                  </Space>
                ),
              },
              {
                key: 'history',
                label: 'Lịch sử',
                children: (
                  <div>
                    {historyQuery.isError ? (
                      <Alert
                        type="error"
                        showIcon
                        style={{ marginBottom: 12 }}
                        message="Không tải được lịch sử khám của bệnh nhân."
                      />
                    ) : null}
                    <Table<PatientHistoryItem>
                      rowKey="appointmentId"
                      size="small"
                      loading={historyQuery.isLoading}
                      columns={historyColumns}
                      dataSource={(historyQuery.data ?? []).filter(
                        (item) => item.medicalRecordId !== record.id,
                      )}
                      pagination={{ pageSize: 10 }}
                      locale={{
                        emptyText: <Empty description="Bệnh nhân chưa có lượt khám trước đó" />,
                      }}
                    />
                  </div>
                ),
              },
            ]}
          />
        </Form>
      </Card>

      {/* Drawer xem bệnh án cũ ở chế độ chỉ đọc */}
      <Drawer
        title="Chi tiết bệnh án cũ (Chỉ đọc)"
        open={Boolean(historyDrawerRecordId)}
        width={720}
        onClose={() => setHistoryDrawerRecordId(null)}
        destroyOnClose
      >
        {historyDetailQuery.isLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin />
          </div>
        ) : historyDetail ? (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Descriptions size="small" bordered column={2}>
              <Descriptions.Item label="Bác sĩ khám">
                {historyDetail.doctorName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Chuyên khoa">
                {historyDetail.specialtyName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Chẩn đoán ICD-10" span={2}>
                {historyDetail.icd10Code ? (
                  <Tag color="blue">
                    {historyDetail.icd10Code}
                    {historyDetail.icd10Name ? ` - ${historyDetail.icd10Name}` : ''}
                  </Tag>
                ) : (
                  '—'
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Nhiệt độ / Mạch">
                {historyDetail.temperatureC ?? '—'} °C · {historyDetail.heartRate ?? '—'} l/p
              </Descriptions.Item>
              <Descriptions.Item label="Huyết áp / BMI">
                {historyDetail.bloodPressure ?? '—'} · BMI: {historyDetail.bmi ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Triệu chứng" span={2}>
                {historyDetail.symptoms || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Ghi chú chẩn đoán" span={2}>
                {historyDetail.diagnosisNote || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Kết luận" span={2}>
                {historyDetail.conclusion || '—'}
              </Descriptions.Item>
            </Descriptions>

            <Typography.Title level={5} style={{ margin: '8px 0 0' }}>
              Đơn thuốc đã kê
            </Typography.Title>
            {historyDetailItems.length > 0 ? (
              <Table<PrescriptionDetailItem>
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={historyDetailItems}
                columns={[
                  { title: 'Thuốc', dataIndex: 'medicineName', key: 'medicineName' },
                  {
                    title: 'SL',
                    key: 'qty',
                    width: 90,
                    render: (_, r) => `${r.quantity} ${r.unit ?? ''}`,
                  },
                  {
                    title: 'Liều dùng',
                    dataIndex: 'dosage',
                    key: 'dosage',
                    render: (v?: string | null) => v || '—',
                  },
                  {
                    title: 'Cách dùng',
                    key: 'usage',
                    render: (_, r) => r.instruction ?? r.usageNote ?? '—',
                  },
                ]}
              />
            ) : (
              <Empty description="Không có đơn thuốc trong lượt khám này" />
            )}

            {(historyDetail.serviceOrders ?? []).length > 0 ? (
              <>
                <Typography.Title level={5} style={{ margin: '8px 0 0' }}>
                  Cận lâm sàng
                </Typography.Title>
                <Table<ServiceOrderItem>
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={historyDetail.serviceOrders ?? []}
                  columns={[
                    { title: 'Dịch vụ', dataIndex: 'serviceName', key: 'serviceName' },
                    {
                      title: 'Trạng thái',
                      dataIndex: 'status',
                      key: 'status',
                      width: 120,
                      render: (st: ServiceOrderStatus) => <StatusTag status={st} />,
                    },
                    {
                      title: 'Kết quả',
                      dataIndex: 'resultText',
                      key: 'resultText',
                      render: (v?: string | null) => v || '—',
                    },
                  ]}
                />
              </>
            ) : null}
          </Space>
        ) : (
          <Empty description="Không có dữ liệu bệnh án" />
        )}
      </Drawer>

      {/* Modal nhập kết quả cận lâm sàng */}
      <Modal
        title={`Nhập kết quả: ${resultModalOrder?.serviceName ?? ''}`}
        open={Boolean(resultModalOrder)}
        okText="Lưu kết quả"
        cancelText="Hủy"
        confirmLoading={updateServiceOrderResultMutation.isPending}
        onOk={() => void handleSubmitServiceOrderResult()}
        onCancel={() => {
          setResultModalOrder(null);
          setResultTextInput('');
        }}
        destroyOnClose
      >
        <Input.TextArea
          rows={5}
          value={resultTextInput}
          placeholder="Nhập kết quả xét nghiệm / chẩn đoán hình ảnh..."
          onChange={(e) => setResultTextInput(e.target.value)}
        />
      </Modal>
    </div>
  );
}

export default ExaminationPage;
