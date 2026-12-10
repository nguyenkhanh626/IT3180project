import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AppModule } from '../../app.module';
import {
  AppointmentSource,
  BloodType,
  Gender,
  InsuranceRate,
  PaymentMethod,
  Role,
} from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AppointmentsService } from '../../modules/appointments/appointments.service';
import { InvoicesService } from '../../modules/invoices/invoices.service';
import { MedicalRecordsService } from '../../modules/medical-records/medical-records.service';
import { PatientsService } from '../../modules/patients/patients.service';
import { PrescriptionsService } from '../../modules/prescriptions/prescriptions.service';

/**
 * Seed khoi luong lon (TV1-12): 10.000 benh nhan + 3 thang lich su kham da thanh toan.
 *
 * Nguyen tac: moi nghiep vu deu goi service cua TV2-TV5 (khong INSERT tho) de
 * state machine lich hen/benh an/hoa don va cach tinh BHYT/gia snapshot luon dung.
 * Sau khi service tao xong, seed backdate cac cot thoi gian (created_at, finalized_at,
 * paid_at...) va danh lai invoice_code theo ngay kham de bao cao 3 thang co du lieu.
 *
 * Chay: npm run seed:bulk (xem docs/k6/README.md). Bien moi truong:
 *   BULK_PATIENTS=10000, BULK_DAYS=90, BULK_VISITS_PER_DAY=40,
 *   BULK_SERVICE_ORDER_RATE=0.2, BULK_UNPAID_RATE=0.05, BULK_SEED=20260101,
 *   BULK_RESET=0 (1 = xoa du lieu bulk cu truoc khi seed lai).
 *
 * Khong nam trong run-seeds.ts: `npm run seed` va CI giu nguyen thoi gian chay.
 */

const TZ = 'Asia/Ho_Chi_Minh';
const BULK_REASON_PREFIX = '[bulk]';
/** 4 so dau CCCD danh rieng cho du lieu bulk (seed demo dung dai 0792...). */
const BULK_ID_CARD_PREFIX = '0791';
const BULK_ID_CARD_MARKER = '0791';
const MAX_BULK_PATIENTS = 90_000;
/** Gio bat dau cac slot 30 phut theo lich lam viec seed cua 03-doctors (T2-T6). */
const SLOT_START_MINUTES = [450, 480, 510, 540, 570, 600, 630, 660, 810, 840, 870, 900, 930, 960];
const PATIENT_BATCH_SIZE = 200;
const MAX_LOGGED_ERRORS = 5;

interface BulkConfig {
  patients: number;
  days: number;
  visitsPerDay: number;
  serviceOrderRate: number;
  unpaidRate: number;
  seed: number;
  reset: boolean;
}

interface DoctorRef {
  id: string;
  userId: string;
  specialtyId: string;
}

interface LabServiceRef {
  id: string;
  specialtyId: string;
}

interface ReferenceData {
  doctors: DoctorRef[];
  patients: string[];
  icd10Codes: string[];
  medicineIds: string[];
  labServices: LabServiceRef[];
  receptionUserId: string;
  cashierUserId: string;
}

interface BackdatedVisit {
  appointmentId: string;
  medicalRecordId: string;
  prescriptionId: string | null;
  invoiceId: string;
  invoiceCode: string;
  source: AppointmentSource;
  /** Phut bat dau slot trong ngay (0..1439). */
  startMinutes: number;
  /** Ngay kham YYYY-MM-DD dung de backdate timestamptz. */
  dateKey: string;
  /** false = hoa don con issued (chua thanh toan) de demo hang doi thu ngan. */
  paid: boolean;
}

interface RandomSource {
  next: () => number;
  int: (maxExclusive: number) => number;
  pick: <T>(items: T[]) => T;
}

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function rateEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : fallback;
}

function flagEnv(name: string): boolean {
  const raw = (process.env[name] ?? '').trim().toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes';
}

function readConfig(): BulkConfig {
  return {
    patients: Math.min(intEnv('BULK_PATIENTS', 10_000), MAX_BULK_PATIENTS),
    days: intEnv('BULK_DAYS', 90),
    visitsPerDay: intEnv('BULK_VISITS_PER_DAY', 40),
    serviceOrderRate: rateEnv('BULK_SERVICE_ORDER_RATE', 0.2),
    unpaidRate: rateEnv('BULK_UNPAID_RATE', 0.05),
    seed: intEnv('BULK_SEED', 20_260_101),
    reset: flagEnv('BULK_RESET'),
  };
}

/** PRNG mulberry32: cung seed cho cung du lieu, khong phu thuoc Math.random. */
function createRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return {
    next,
    int: (maxExclusive: number): number => Math.floor(next() * maxExclusive),
    pick: <T>(items: T[]): T => items[Math.floor(next() * items.length)],
  };
}

function todayInVietnam(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

/** Thu trong tuan theo ISO: 1 = thu 2 ... 7 = chu nhat (giong AppointmentsService). */
function isoWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Timestamptz literal theo gio Viet Nam, vi du 2026-01-05 08:15:00+07. */
function timestampAt(dateStr: string, minutes: number): string {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${dateStr} ${hh}:${mm}:00+07`;
}

function formatInvoiceCode(dateStr: string, sequence: number): string {
  return `HD-${dateStr.replace(/-/g, '')}-${String(sequence).padStart(4, '0')}`;
}

function bulkIdCard(index: number): string {
  return `${BULK_ID_CARD_PREFIX}${String(index).padStart(8, '0')}`;
}

function bulkPhone(index: number): string {
  return `0399${String(index).padStart(6, '0')}`;
}

const SURNAMES = [
  'Nguyễn',
  'Trần',
  'Lê',
  'Phạm',
  'Hoàng',
  'Vũ',
  'Đặng',
  'Bùi',
  'Đỗ',
  'Ngô',
  'Dương',
  'Lý',
];

const MIDDLE_NAMES = ['Văn', 'Thị', 'Minh', 'Đức', 'Quang', 'Ngọc', 'Thanh', 'Hoàng', 'Thu', 'Gia'];

const GIVEN_NAMES = [
  'An',
  'Bình',
  'Châu',
  'Dũng',
  'Hà',
  'Hùng',
  'Khánh',
  'Lan',
  'Minh',
  'Ngọc',
  'Phúc',
  'Quân',
  'Thảo',
  'Trang',
  'Tuấn',
  'Vy',
  'Long',
  'Mai',
  'Phương',
  'Sơn',
];

const BLOOD_TYPES = [
  BloodType.APositive,
  BloodType.BPositive,
  BloodType.OPositive,
  BloodType.ABPositive,
  BloodType.ONegative,
  BloodType.ANegative,
];

const INSURANCE_RATES = [
  InsuranceRate.None,
  InsuranceRate.None,
  InsuranceRate.None,
  InsuranceRate.Rate80,
  InsuranceRate.Rate80,
  InsuranceRate.Rate80,
  InsuranceRate.Rate95,
  InsuranceRate.Rate100,
];

const SYMPTOMS = [
  'Ho khan, đau họng 3 ngày',
  'Sốt nhẹ, mệt mỏi',
  'Đau bụng âm ỉ, ăn không ngon',
  'Đau đầu, chóng mặt',
  'Đau lưng sau khi mang vác',
  'Chảy mũi, nghẹt mũi',
  'Đau răng hàm dưới',
  'Khó tiêu, ợ nóng',
];

const CONCLUSIONS = [
  'Theo dõi thêm 5 ngày, tái khám nếu sốt cao',
  'Uống thuốc đúng liều, hạn chế đồ lạnh',
  'Kiểm tra lại sau 1 tuần',
  'Nghỉ ngơi, bổ sung nước',
  'Tái khám khi có dấu hiệu bất thường',
];

/**
 * Ma ICD-10 benh thong thuong (co trong data/icd10.csv) de bao cao top benh co y nghia.
 * Ma nao khong co trong DB se bi loai bo khi nap tham chieu.
 */
const COMMON_ICD10_CODES = [
  'J00',
  'J06.9',
  'J20.9',
  'J18.9',
  'J45.9',
  'K30',
  'K29.7',
  'K21.9',
  'K59.0',
  'I10',
  'I25.9',
  'E11.9',
  'E78.5',
  'M54.5',
  'N39.0',
  'L20.9',
  'H10.9',
  'A09',
];

async function loadReferenceData(dataSource: DataSource): Promise<ReferenceData> {
  const doctorRows: Array<{ id: string; userId: string; specialtyId: string }> =
    await dataSource.query(
      `SELECT d.id, d.user_id AS "userId", d.specialty_id AS "specialtyId"
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       ORDER BY u.username ASC`,
    );

  const icdRows: Array<{ code: string }> = await dataSource.query(
    `SELECT code FROM icd10 ORDER BY code ASC`,
  );

  const medicineRows: Array<{ id: string }> = await dataSource.query(
    `SELECT id FROM medicines WHERE is_active = true ORDER BY code ASC LIMIT 60`,
  );

  const labRows: Array<{ id: string; specialtyId: string }> = await dataSource.query(
    `SELECT id, specialty_id AS "specialtyId"
     FROM services
     WHERE type IN ('lab', 'imaging') AND is_active = true
     ORDER BY code ASC`,
  );

  const staffRows: Array<{ id: string }> = await dataSource.query(
    `SELECT id FROM users WHERE username = 'letan1' LIMIT 1`,
  );

  const patientRows: Array<{ id: string }> = await dataSource.query(
    `SELECT id FROM patients WHERE id_card LIKE $1 ORDER BY id_card ASC`,
    [`${BULK_ID_CARD_MARKER}%`],
  );

  if (doctorRows.length === 0) {
    throw new Error('Chưa có bác sĩ trong DB. Chạy "npm run seed" trước khi seed:bulk.');
  }
  if (icdRows.length === 0) {
    throw new Error('Chưa có danh mục ICD-10. Chạy "npm run seed" trước khi seed:bulk.');
  }
  if (medicineRows.length === 0) {
    throw new Error('Chưa có danh mục thuốc. Chạy "npm run seed" trước khi seed:bulk.');
  }
  if (staffRows.length === 0) {
    throw new Error('Chưa có tài khoản letan1. Chạy "npm run seed" trước khi seed:bulk.');
  }

  const commonIcd = COMMON_ICD10_CODES.filter((code) => icdRows.some((row) => row.code === code));
  const icd10Codes = commonIcd.length >= 5 ? commonIcd : icdRows.map((row) => row.code);

  return {
    doctors: doctorRows.map((row) => ({
      id: row.id,
      userId: row.userId,
      specialtyId: row.specialtyId,
    })),
    patients: patientRows.map((row) => row.id),
    icd10Codes,
    medicineIds: medicineRows.map((row) => row.id),
    labServices: labRows.map((row) => ({ id: row.id, specialtyId: row.specialtyId })),
    receptionUserId: staffRows[0].id,
    cashierUserId: staffRows[0].id,
  };
}

/**
 * Xoa dung thu tu khoa ngoai toan bo du lieu bulk (giu nguyen du lieu seed demo).
 * Nhan dien bang marker: appointments.reason LIKE '[bulk]%' va dai CCCD bulk.
 */
async function resetBulkData(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const reasonLike = `${BULK_REASON_PREFIX}%`;
    await manager.query(
      `CREATE TEMP TABLE _bulk_appt ON COMMIT DROP AS
       SELECT id FROM appointments WHERE reason LIKE $1`,
      [reasonLike],
    );
    await manager.query(
      `CREATE TEMP TABLE _bulk_mr ON COMMIT DROP AS
       SELECT id FROM medical_records WHERE appointment_id IN (SELECT id FROM _bulk_appt)`,
    );
    await manager.query(
      `CREATE TEMP TABLE _bulk_rx ON COMMIT DROP AS
       SELECT id FROM prescriptions WHERE medical_record_id IN (SELECT id FROM _bulk_mr)`,
    );
    await manager.query(
      `CREATE TEMP TABLE _bulk_inv ON COMMIT DROP AS
       SELECT id FROM invoices WHERE appointment_id IN (SELECT id FROM _bulk_appt)`,
    );

    await manager.query(
      `DELETE FROM invoice_details WHERE invoice_id IN (SELECT id FROM _bulk_inv)`,
    );
    await manager.query(
      `DELETE FROM prescription_details WHERE prescription_id IN (SELECT id FROM _bulk_rx)`,
    );
    await manager.query(
      `DELETE FROM service_orders WHERE medical_record_id IN (SELECT id FROM _bulk_mr)`,
    );
    await manager.query(`DELETE FROM prescriptions WHERE id IN (SELECT id FROM _bulk_rx)`);
    await manager.query(`DELETE FROM invoices WHERE id IN (SELECT id FROM _bulk_inv)`);
    await manager.query(`DELETE FROM medical_records WHERE id IN (SELECT id FROM _bulk_mr)`);
    await manager.query(`DELETE FROM appointments WHERE id IN (SELECT id FROM _bulk_appt)`);
    await manager.query(`DELETE FROM patients WHERE id_card LIKE $1 AND user_id IS NULL`, [
      `${BULK_ID_CARD_MARKER}%`,
    ]);
  });
}

async function loadExistingBulkIdCards(dataSource: DataSource): Promise<Set<string>> {
  const rows: Array<{ idCard: string }> = await dataSource.query(
    `SELECT id_card AS "idCard" FROM patients WHERE id_card LIKE $1`,
    [`${BULK_ID_CARD_MARKER}%`],
  );
  return new Set(rows.map((row) => row.idCard));
}

async function seedBulkPatients(
  dataSource: DataSource,
  patientsService: PatientsService,
  config: BulkConfig,
  rng: RandomSource,
): Promise<void> {
  const existingCards = await loadExistingBulkIdCards(dataSource);
  if (existingCards.size >= config.patients) {
    console.log(
      `[99-bulk] Bỏ qua tạo bệnh nhân: đã có ${existingCards.size}/${config.patients} hồ sơ bulk.`,
    );
    return;
  }

  console.log(`[99-bulk] Tạo bệnh nhân bulk: ${existingCards.size} -> ${config.patients}`);
  let created = 0;
  for (let index = 1; index <= config.patients; index += 1) {
    if (existingCards.has(bulkIdCard(index))) {
      continue;
    }

    const insuranceRate = rng.pick(INSURANCE_RATES);
    const hasInsurance = insuranceRate !== InsuranceRate.None;
    const birthYear = 1940 + rng.int(76);
    const birthMonth = String(1 + rng.int(12)).padStart(2, '0');
    const birthDay = String(1 + rng.int(28)).padStart(2, '0');

    await patientsService.create({
      fullName: `${rng.pick(SURNAMES)} ${rng.pick(MIDDLE_NAMES)} ${rng.pick(GIVEN_NAMES)}`,
      dob: `${birthYear}-${birthMonth}-${birthDay}`,
      gender: rng.next() < 0.52 ? Gender.Female : Gender.Male,
      idCard: bulkIdCard(index),
      phone: bulkPhone(index),
      address: `${1 + rng.int(300)} phố ${rng.pick(SURNAMES)}, phường Bạch Mai, Hà Nội`,
      bloodType: rng.pick(BLOOD_TYPES),
      allergyNote: rng.next() < 0.12 ? 'Dị ứng Penicillin' : undefined,
      insuranceCode: hasInsurance ? `DN4010${String(index).padStart(8, '0')}` : undefined,
      insuranceRate,
      insuranceExpiry: hasInsurance ? (rng.next() < 0.1 ? '2025-12-31' : '2030-12-31') : undefined,
    });

    created += 1;
    if (index % PATIENT_BATCH_SIZE === 0) {
      console.log(`[99-bulk]   ... ${index}/${config.patients} bệnh nhân`);
    }
  }

  console.log(`[99-bulk] Đã tạo ${created} hồ sơ bệnh nhân bulk.`);
}

/** Danh sach slot kham trong 1 ngay: moi gio bat dau x moi bac si. */
function buildDaySlots(doctors: DoctorRef[], visitsPerDay: number) {
  const slots: Array<{ doctor: DoctorRef; startMinutes: number }> = [];
  for (const startMinutes of SLOT_START_MINUTES) {
    for (const doctor of doctors) {
      slots.push({ doctor, startMinutes });
      if (slots.length >= visitsPerDay) {
        return slots;
      }
    }
  }
  return slots;
}

/**
 * Backdate cac cot thoi gian sau khi service tao xong nghiep vu:
 * appointments/medical_records/prescriptions/invoices deu mac dinh now().
 * Danh lai invoice_code HD-YYYYMMDD-XXXX theo ngay kham de bao cao 3 thang dung.
 */
async function backdateVisits(dataSource: DataSource, visits: BackdatedVisit[]): Promise<void> {
  if (visits.length === 0) {
    return;
  }

  const appointmentIds = visits.map((v) => v.appointmentId);
  const appointmentCreatedAt = visits.map((v) => timestampAt(v.dateKey, v.startMinutes - 15));
  const checkedInAt = visits.map((v) => timestampAt(v.dateKey, v.startMinutes - 5));
  const sources = visits.map((v) => v.source);
  const recordIds = visits.map((v) => v.medicalRecordId);
  const recordCreatedAt = visits.map((v) => timestampAt(v.dateKey, v.startMinutes));
  const finalizedAt = visits.map((v) => timestampAt(v.dateKey, v.startMinutes + 30));

  const prescriptionVisits = visits.filter((v) => v.prescriptionId !== null);
  const invoiceIds = visits.map((v) => v.invoiceId);
  const invoiceCodes = visits.map((v) => v.invoiceCode);
  const invoiceCreatedAt = visits.map((v) => timestampAt(v.dateKey, v.startMinutes + 30));
  const paidAt = visits.map((v) => (v.paid ? timestampAt(v.dateKey, v.startMinutes + 45) : null));

  await dataSource.query(
    `UPDATE appointments a
     SET created_at = v.created_at,
         updated_at = v.created_at,
         checked_in_at = v.checked_in_at,
         source = v.source
     FROM unnest($1::uuid[], $2::timestamptz[], $3::timestamptz[], $4::text[])
       AS v(id, created_at, checked_in_at, source)
     WHERE a.id = v.id`,
    [appointmentIds, appointmentCreatedAt, checkedInAt, sources],
  );

  await dataSource.query(
    `UPDATE medical_records mr
     SET created_at = v.created_at,
         updated_at = v.finalized_at,
         finalized_at = v.finalized_at
     FROM unnest($1::uuid[], $2::timestamptz[], $3::timestamptz[])
       AS v(id, created_at, finalized_at)
     WHERE mr.id = v.id`,
    [recordIds, recordCreatedAt, finalizedAt],
  );

  if (prescriptionVisits.length > 0) {
    await dataSource.query(
      `UPDATE prescriptions pr
       SET created_at = v.created_at,
           updated_at = v.finalized_at,
           issued_at = v.finalized_at
       FROM unnest($1::uuid[], $2::timestamptz[], $3::timestamptz[])
         AS v(id, created_at, finalized_at)
       WHERE pr.id = v.id`,
      [
        prescriptionVisits.map((v) => v.prescriptionId),
        prescriptionVisits.map((v) => timestampAt(v.dateKey, v.startMinutes + 20)),
        prescriptionVisits.map((v) => timestampAt(v.dateKey, v.startMinutes + 30)),
      ],
    );
  }

  await dataSource.query(
    `UPDATE invoices i
     SET invoice_code = v.invoice_code,
         created_at = v.created_at,
         updated_at = v.created_at,
         paid_at = v.paid_at
     FROM unnest($1::uuid[], $2::text[], $3::timestamptz[], $4::timestamptz[])
       AS v(id, invoice_code, created_at, paid_at)
     WHERE i.id = v.id`,
    [invoiceIds, invoiceCodes, invoiceCreatedAt, paidAt],
  );
}

interface VisitServices {
  appointmentsService: AppointmentsService;
  medicalRecordsService: MedicalRecordsService;
  prescriptionsService: PrescriptionsService;
  invoicesService: InvoicesService;
  receptionist: AuthUser;
  cashierId: string;
}

interface CreateVisitParams {
  services: VisitServices;
  ref: ReferenceData;
  doctor: DoctorRef;
  dateKey: string;
  startMinutes: number;
  patientId: string;
  invoiceSeq: number;
  rng: RandomSource;
  config: BulkConfig;
}

function minutesToTime(total: number): string {
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:00`;
}

/**
 * 1 luot kham tron ven qua service TV2-TV5:
 * dat lich -> check-in -> bat dau kham -> nhap benh an -> (can lam sang) ->
 * ke don -> chot benh an (tu sinh hoa don) -> thu tien (neu co).
 */
async function createVisit(params: CreateVisitParams): Promise<BackdatedVisit> {
  const { services, ref, doctor, dateKey, startMinutes, patientId, invoiceSeq, rng, config } =
    params;
  const doctorUser: AuthUser = { id: doctor.userId, role: Role.Doctor };

  const appointment = await services.appointmentsService.create(
    {
      doctorId: doctor.id,
      appointmentDate: dateKey,
      startTime: minutesToTime(startMinutes),
      patientId,
      reason: `${BULK_REASON_PREFIX} Khám bệnh`,
    },
    services.receptionist,
  );

  await services.appointmentsService.checkIn(appointment.id);

  const record = await services.medicalRecordsService.startExamination(
    { appointmentId: appointment.id },
    doctorUser,
  );

  const systolic = 100 + rng.int(40);
  const diastolic = 60 + rng.int(25);
  const icdIndex = Math.min(
    Math.floor(Math.pow(rng.next(), 2) * ref.icd10Codes.length),
    ref.icd10Codes.length - 1,
  );

  await services.medicalRecordsService.update(
    record.id,
    {
      heightCm: 150 + rng.int(31),
      weightKg: 45 + rng.int(41),
      temperatureC: 36 + Math.round(rng.next() * 20) / 10,
      heartRate: 65 + rng.int(30),
      respiratoryRate: 14 + rng.int(6),
      bloodPressure: `${systolic}/${diastolic}`,
      spo2: 95 + rng.int(5),
      symptoms: rng.pick(SYMPTOMS),
      icd10Code: ref.icd10Codes[icdIndex],
      conclusion: rng.pick(CONCLUSIONS),
    },
    doctorUser,
  );

  if (rng.next() < config.serviceOrderRate) {
    const bySpecialty = ref.labServices.filter((svc) => svc.specialtyId === doctor.specialtyId);
    const pool = bySpecialty.length > 0 ? bySpecialty : ref.labServices;
    if (pool.length > 0) {
      const orders = await services.medicalRecordsService.createServiceOrders(
        record.id,
        { serviceIds: [rng.pick(pool).id] },
        doctorUser,
      );
      const order = orders[0];
      if (order) {
        await services.medicalRecordsService.updateServiceOrderResult(
          order.id,
          { resultText: 'Chỉ số trong giới hạn bình thường, không phát hiện bất thường.' },
          doctorUser,
        );
      }
    }
  }

  let prescriptionId: string | null = null;
  const medicineCount = rng.next() < 0.15 ? 0 : 1 + rng.int(3);
  if (medicineCount > 0) {
    const chosen = new Set<string>();
    while (chosen.size < Math.min(medicineCount, ref.medicineIds.length)) {
      chosen.add(rng.pick(ref.medicineIds));
    }
    const result = await services.prescriptionsService.upsertForMedicalRecord(
      record.id,
      {
        note: 'Tái khám nếu không đỡ sau 5 ngày',
        items: Array.from(chosen).map((medicineId) => ({
          medicineId,
          quantity: 5 + rng.int(16),
          dosage: '1 viên/lần',
          frequency: rng.pick(['Ngày 2 lần', 'Ngày 3 lần', 'Sáng và tối']),
          durationDays: 3 + rng.int(5),
          instruction: 'Uống sau ăn',
        })),
      },
      doctorUser,
    );
    prescriptionId = result.prescription.id;
  }

  const { invoice } = await services.medicalRecordsService.finalize(record.id, doctorUser);
  const paid = rng.next() >= config.unpaidRate;
  if (paid) {
    await services.invoicesService.pay(
      invoice.id,
      {
        amount: invoice.totalAmount,
        method: rng.next() < 0.7 ? PaymentMethod.Cash : PaymentMethod.Transfer,
      },
      services.cashierId,
    );
  }

  return {
    appointmentId: appointment.id,
    medicalRecordId: record.id,
    prescriptionId,
    invoiceId: invoice.id,
    invoiceCode: formatInvoiceCode(dateKey, invoiceSeq),
    source: rng.next() < 0.6 ? AppointmentSource.Online : AppointmentSource.WalkIn,
    startMinutes,
    dateKey,
    paid,
  };
}

interface SeedVisitsParams {
  dataSource: DataSource;
  services: VisitServices;
  ref: ReferenceData;
  config: BulkConfig;
  rng: RandomSource;
}

async function seedVisits(params: SeedVisitsParams): Promise<void> {
  const { dataSource, services, ref, config, rng } = params;
  const maxPerDay = ref.doctors.length * SLOT_START_MINUTES.length;
  const visitsPerDay = Math.min(config.visitsPerDay, maxPerDay);
  if (visitsPerDay < config.visitsPerDay) {
    console.warn(
      `[99-bulk] BULK_VISITS_PER_DAY=${config.visitsPerDay} vượt tối đa ${maxPerDay}/ngày, dùng ${visitsPerDay}.`,
    );
  }

  const today = todayInVietnam();
  let patientCursor = 0;
  let totalCreated = 0;
  let totalFailed = 0;
  let processedDays = 0;
  let skippedDays = 0;

  for (let offset = config.days; offset >= 1; offset -= 1) {
    const dateKey = addDays(today, -offset);
    if (isoWeekday(dateKey) >= 6) {
      continue;
    }

    const existingRows: Array<{ total: string | number }> = await dataSource.query(
      `SELECT COUNT(*)::int AS total
       FROM appointments
       WHERE appointment_date = $1 AND reason LIKE $2`,
      [dateKey, `${BULK_REASON_PREFIX}%`],
    );
    if (Number(existingRows[0]?.total ?? 0) > 0) {
      skippedDays += 1;
      continue;
    }

    const slots = buildDaySlots(ref.doctors, visitsPerDay);
    const backdated: BackdatedVisit[] = [];
    const errors: string[] = [];
    let failed = 0;

    for (let index = 0; index < slots.length; index += 1) {
      const slot = slots[index];
      const patientId = ref.patients[patientCursor % ref.patients.length];
      patientCursor += 1;
      try {
        backdated.push(
          await createVisit({
            services,
            ref,
            doctor: slot.doctor,
            dateKey,
            startMinutes: slot.startMinutes,
            patientId,
            invoiceSeq: index + 1,
            rng,
            config,
          }),
        );
      } catch (error) {
        failed += 1;
        if (errors.length < MAX_LOGGED_ERRORS) {
          errors.push(error instanceof Error ? error.message : String(error));
        }
      }
    }

    await backdateVisits(dataSource, backdated);
    totalCreated += backdated.length;
    totalFailed += failed;
    processedDays += 1;

    const tail = errors.length > 0 ? ` | lỗi mẫu: ${errors.join(' / ')}` : '';
    console.log(
      `[99-bulk] ${dateKey}: ${backdated.length} lượt ok, ${failed} lỗi (tổng ${totalCreated})${tail}`,
    );
  }

  console.log(
    `[99-bulk] Lịch sử khám: ${totalCreated} lượt trong ${processedDays} ngày` +
      ` (bỏ qua ${skippedDays} ngày đã có dữ liệu, ${totalFailed} lỗi).`,
  );
}

async function main(): Promise<void> {
  const config = readConfig();
  console.log(
    '[99-bulk] Cấu hình:',
    `bệnh nhân=${config.patients}, ngày=${config.days}, lượt/ngày=${config.visitsPerDay},`,
    `tỉ lệ CLS=${config.serviceOrderRate}, tỉ lệ chưa thu tiền=${config.unpaidRate},`,
    `seed=${config.seed}, reset=${config.reset}`,
  );

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  try {
    const dataSource = app.get<DataSource>(getDataSourceToken());
    const patientsService = app.get(PatientsService);
    const rng = createRandom(config.seed);

    if (config.reset) {
      console.log('[99-bulk] BULK_RESET=1 -> xoá dữ liệu bulk cũ.');
      await resetBulkData(dataSource);
    }

    await seedBulkPatients(dataSource, patientsService, config, rng);

    const ref = await loadReferenceData(dataSource);
    if (ref.patients.length === 0) {
      throw new Error('Chưa có bệnh nhân bulk sau khi tạo, kiểm tra lại bước seed bệnh nhân.');
    }
    console.log(
      `[99-bulk] Tham chiếu: ${ref.doctors.length} bác sĩ, ${ref.patients.length} bệnh nhân bulk,`,
      `${ref.medicineIds.length} thuốc, ${ref.labServices.length} dịch vụ CLS, ${ref.icd10Codes.length} mã ICD-10.`,
    );

    const services: VisitServices = {
      appointmentsService: app.get(AppointmentsService),
      medicalRecordsService: app.get(MedicalRecordsService),
      prescriptionsService: app.get(PrescriptionsService),
      invoicesService: app.get(InvoicesService),
      receptionist: { id: ref.receptionUserId, role: Role.Receptionist },
      cashierId: ref.cashierUserId,
    };

    await seedVisits({ dataSource, services, ref, config, rng });
    console.log('[99-bulk] Hoàn tất.');
  } finally {
    await app.close();
  }
}

void main().catch((error: unknown) => {
  console.error('[99-bulk] Thất bại:', error);
  process.exitCode = 1;
});
