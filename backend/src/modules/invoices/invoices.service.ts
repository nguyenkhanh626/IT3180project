import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { DateRangeDto } from '../../common/dto/date-range.dto';
import { InvoiceItemType, InvoiceStatus, PrescriptionStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { CounterService } from '../../common/services/counter.service';
import { OwnershipService } from '../../common/services/ownership.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { CancelInvoiceDto } from './dto/cancel-invoice.dto';
import { PayInvoiceDto } from './dto/pay-invoice.dto';
import { QueryInvoicesDto } from './dto/query-invoices.dto';
import { InvoiceDetail } from './entities/invoice-detail.entity';
import { Invoice } from './entities/invoice.entity';
import { calculateInvoice, InvoiceCalculatorItem, PatientInsurance } from './invoice-calculator';
import { assertInvoiceTransition } from './invoice-state';

export interface InvoiceListItem {
  id: string;
  invoiceCode: string;
  appointmentId: string;
  status: InvoiceStatus;
  subtotal: number;
  insuranceAmount: number;
  totalAmount: number;
  paymentMethod: string | null;
  paidAt: Date | null;
  createdAt: Date;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    phone: string | null;
  };
}

export interface PaginatedInvoicesResult {
  data: InvoiceListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface InvoiceDetailResponse extends Invoice {
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    dob: string | null;
    phone: string | null;
    address: string | null;
    insuranceCode: string | null;
    insuranceRate: number;
  };
  doctorName: string | null;
  specialtyName: string | null;
  cashierName: string | null;
}

export interface CancelInvoiceResult {
  cancelledInvoice: Invoice;
  cancelReason: string;
  replacementInvoice: Invoice | null;
}

export interface RevenueByType {
  consultation: number;
  service: number;
  medicine: number;
}

export interface DailyRevenueItem {
  date: string;
  invoiceCount: number;
  subtotal: number;
  insuranceAmount: number;
  totalAmount: number;
  byType: RevenueByType;
}

export interface RevenueReportResult {
  from: string;
  to: string;
  summary: {
    invoiceCount: number;
    subtotal: number;
    insuranceAmount: number;
    totalAmount: number;
    byType: RevenueByType;
  };
  daily: DailyRevenueItem[];
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Invoice)
    private readonly invoiceRepo: Repository<Invoice>,
    @InjectRepository(InvoiceDetail)
    private readonly invoiceDetailRepo: Repository<InvoiceDetail>,
    private readonly counterService: CounterService,
    private readonly ownershipService: OwnershipService,
    @Inject(forwardRef(() => PrescriptionsService))
    private readonly prescriptionsService: PrescriptionsService,
  ) {}

  private formatInvoiceCode(todayStr: string, sequence: number): string {
    const compactDate = todayStr.replace(/-/g, '');
    const paddedSeq = String(sequence).padStart(4, '0');
    return `HD-${compactDate}-${paddedSeq}`;
  }

  private formatDateInVietnam(date: Date | string): string {
    if (date instanceof Date) {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(date);
    }
    return String(date).slice(0, 10);
  }

  private escapeLikePattern(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  async createForVisit(
    appointmentId: string,
    manager: EntityManager,
    options?: { excludeMedicines?: boolean },
  ): Promise<Invoice> {
    const invRepo = manager.getRepository(Invoice);
    const detailRepo = manager.getRepository(InvoiceDetail);

    const activeInvoice = await invRepo.findOne({
      where: {
        appointmentId,
        status: In([InvoiceStatus.Issued, InvoiceStatus.Paid]),
      },
    });
    if (activeInvoice) {
      throw AppError.conflict(
        ErrorCodes.INVOICE_ALREADY_EXISTS,
        'Lượt khám này đã có hóa đơn đang hiệu lực',
      );
    }

    const visitRows: Array<{
      appointmentId: string;
      patientId: string;
      specialtyId: string;
      insuranceCode: string | null;
      insuranceRate: number | string | null;
      insuranceExpiry: Date | string | null;
    }> = await manager.query(
      `SELECT a.id AS "appointmentId",
              a.patient_id AS "patientId",
              d.specialty_id AS "specialtyId",
              p.insurance_code AS "insuranceCode",
              p.insurance_rate AS "insuranceRate",
              p.insurance_expiry AS "insuranceExpiry"
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN patients p ON p.id = a.patient_id
       WHERE a.id = $1`,
      [appointmentId],
    );

    if (!visitRows || visitRows.length === 0) {
      throw AppError.notFound(
        ErrorCodes.APPOINTMENT_NOT_FOUND,
        'Không tìm thấy lịch khám để lập hóa đơn',
      );
    }

    const visit = visitRows[0];

    const consultRows: Array<{
      id: string;
      name: string;
      price: number | string;
      insuranceCovered: boolean;
    }> = await manager.query(
      `SELECT id, name, price, insurance_covered AS "insuranceCovered"
       FROM services
       WHERE specialty_id = $1 AND type = 'consultation' AND is_active = true
       ORDER BY id ASC
       LIMIT 1`,
      [visit.specialtyId],
    );

    if (!consultRows || consultRows.length === 0) {
      throw AppError.badRequest(
        ErrorCodes.CONSULTATION_SERVICE_NOT_FOUND,
        'Không tìm thấy dịch vụ khám cho chuyên khoa của bác sĩ',
      );
    }

    const consult = consultRows[0];
    const items: InvoiceCalculatorItem[] = [
      {
        type: 'consultation',
        refId: consult.id,
        name: consult.name,
        quantity: 1,
        unitPrice: Number(consult.price),
        insuranceCovered: Boolean(consult.insuranceCovered),
      },
    ];

    const mrRows: Array<{ id: string }> = await manager.query(
      `SELECT id FROM medical_records WHERE appointment_id = $1 LIMIT 1`,
      [appointmentId],
    );

    if (mrRows && mrRows.length > 0) {
      const medicalRecordId = mrRows[0].id;

      const serviceOrderRows: Array<{
        refId: string;
        name: string;
        unitPrice: number | string;
        insuranceCovered: boolean;
      }> = await manager.query(
        `SELECT so.service_id AS "refId",
                s.name AS "name",
                so.unit_price AS "unitPrice",
                s.insurance_covered AS "insuranceCovered"
         FROM service_orders so
         JOIN services s ON s.id = so.service_id
         WHERE so.medical_record_id = $1 AND so.status = 'completed'`,
        [medicalRecordId],
      );

      for (const row of serviceOrderRows ?? []) {
        items.push({
          type: 'service',
          refId: row.refId,
          name: row.name,
          quantity: 1,
          unitPrice: Number(row.unitPrice),
          insuranceCovered: Boolean(row.insuranceCovered),
        });
      }

      if (!options?.excludeMedicines) {
        const medicineRows: Array<{
          refId: string;
          name: string;
          quantity: number | string;
          unitPrice: number | string;
          insuranceCovered: boolean;
        }> = await manager.query(
          `SELECT pd.medicine_id AS "refId",
                  m.name AS "name",
                  pd.quantity AS "quantity",
                  pd.unit_price AS "unitPrice",
                  m.insurance_covered AS "insuranceCovered"
           FROM prescriptions pr
           JOIN prescription_details pd ON pd.prescription_id = pr.id
           JOIN medicines m ON m.id = pd.medicine_id
           WHERE pr.medical_record_id = $1
             AND pr.status IN ('draft', 'issued', 'dispensed')`,
          [medicalRecordId],
        );

        for (const row of medicineRows ?? []) {
          items.push({
            type: 'medicine',
            refId: row.refId,
            name: row.name,
            quantity: Number(row.quantity),
            unitPrice: Number(row.unitPrice),
            insuranceCovered: Boolean(row.insuranceCovered),
          });
        }
      }
    }

    const insurance: PatientInsurance | null = visit.insuranceCode
      ? {
          code: visit.insuranceCode,
          rate: Number(visit.insuranceRate ?? 0),
          expiry: visit.insuranceExpiry,
        }
      : null;

    const todayStr = this.formatDateInVietnam(new Date());
    const calculation = calculateInvoice(items, insurance, todayStr);
    const seq = await this.counterService.next('invoice_code', todayStr, manager);
    const invoiceCode = this.formatInvoiceCode(todayStr, seq);

    const invoiceEntity = invRepo.create({
      invoiceCode,
      appointmentId,
      status: InvoiceStatus.Issued,
      subtotal: calculation.subtotal,
      insuranceAmount: calculation.insuranceAmount,
      totalAmount: calculation.total,
      paymentMethod: null,
      paidAt: null,
      cashierId: null,
    });

    const savedInvoice = await invRepo.save(invoiceEntity);

    const detailEntities = calculation.items.map((item) =>
      detailRepo.create({
        invoiceId: savedInvoice.id,
        itemType: item.type as InvoiceItemType,
        refId: item.refId,
        itemName: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        insuranceAmount: item.insuranceAmount,
        amount: item.amount,
      }),
    );

    const savedDetails = detailEntities.length > 0 ? await detailRepo.save(detailEntities) : [];
    savedInvoice.details = savedDetails;

    return savedInvoice;
  }

  async isPaid(appointmentId: string, manager?: EntityManager): Promise<boolean> {
    const repo = manager ? manager.getRepository(Invoice) : this.invoiceRepo;
    const paidInvoice = await repo.findOne({
      where: {
        appointmentId,
        status: InvoiceStatus.Paid,
      },
    });
    return Boolean(paidInvoice);
  }

  async findAll(query: QueryInvoicesDto): Promise<PaginatedInvoicesResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.status) {
      params.push(query.status);
      conditions.push(`i.status = $${params.length}`);
    }

    if (query.date) {
      params.push(query.date);
      conditions.push(
        `(i.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = $${params.length}::date`,
      );
    }

    const trimmedQ = query.q?.trim();
    if (trimmedQ) {
      params.push(`%${this.escapeLikePattern(trimmedQ)}%`);
      const idx = params.length;
      conditions.push(
        `(i.invoice_code ILIKE $${idx} ESCAPE '\\' OR unaccent(p.full_name) ILIKE unaccent($${idx}) ESCAPE '\\' OR p.phone ILIKE $${idx} ESCAPE '\\' OR p.patient_code ILIKE $${idx} ESCAPE '\\')`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows: Array<{ total: string | number }> = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total
         FROM invoices i
         JOIN appointments a ON a.id = i.appointment_id
         JOIN patients p ON p.id = a.patient_id
         ${whereClause}`,
      params,
    );

    const total = Number(countRows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const rows: Array<{
      id: string;
      invoiceCode: string;
      appointmentId: string;
      status: InvoiceStatus;
      subtotal: string | number;
      insuranceAmount: string | number;
      totalAmount: string | number;
      paymentMethod: string | null;
      paidAt: Date | null;
      createdAt: Date;
      patientId: string;
      patientCode: string;
      patientFullName: string;
      patientPhone: string | null;
    }> = await this.dataSource.query(
      `SELECT i.id,
              i.invoice_code AS "invoiceCode",
              i.appointment_id AS "appointmentId",
              i.status,
              i.subtotal,
              i.insurance_amount AS "insuranceAmount",
              i.total_amount AS "totalAmount",
              i.payment_method AS "paymentMethod",
              i.paid_at AS "paidAt",
              i.created_at AS "createdAt",
              p.id AS "patientId",
              p.patient_code AS "patientCode",
              p.full_name AS "patientFullName",
              p.phone AS "patientPhone"
       FROM invoices i
       JOIN appointments a ON a.id = i.appointment_id
       JOIN patients p ON p.id = a.patient_id
       ${whereClause}
       ORDER BY i.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      listParams,
    );

    const data: InvoiceListItem[] = rows.map((r) => ({
      id: r.id,
      invoiceCode: r.invoiceCode,
      appointmentId: r.appointmentId,
      status: r.status,
      subtotal: Number(r.subtotal),
      insuranceAmount: Number(r.insuranceAmount),
      totalAmount: Number(r.totalAmount),
      paymentMethod: r.paymentMethod,
      paidAt: r.paidAt,
      createdAt: r.createdAt,
      patient: {
        id: r.patientId,
        patientCode: r.patientCode,
        fullName: r.patientFullName,
        phone: r.patientPhone,
      },
    }));

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, currentUser: AuthUser): Promise<InvoiceDetailResponse> {
    const rows: Array<{
      id: string;
      invoiceCode: string;
      appointmentId: string;
      status: InvoiceStatus;
      subtotal: string | number;
      insuranceAmount: string | number;
      totalAmount: string | number;
      paymentMethod: Invoice['paymentMethod'];
      paidAt: Date | null;
      cashierId: string | null;
      createdAt: Date;
      updatedAt: Date;
      patientId: string;
      patientCode: string;
      patientFullName: string;
      patientDob: string | Date | null;
      patientPhone: string | null;
      patientAddress: string | null;
      insuranceCode: string | null;
      insuranceRate: number | string | null;
      doctorName: string | null;
      specialtyName: string | null;
      cashierName: string | null;
    }> = await this.dataSource.query(
      `SELECT i.id,
              i.invoice_code AS "invoiceCode",
              i.appointment_id AS "appointmentId",
              i.status,
              i.subtotal,
              i.insurance_amount AS "insuranceAmount",
              i.total_amount AS "totalAmount",
              i.payment_method AS "paymentMethod",
              i.paid_at AS "paidAt",
              i.cashier_id AS "cashierId",
              i.created_at AS "createdAt",
              i.updated_at AS "updatedAt",
              p.id AS "patientId",
              p.patient_code AS "patientCode",
              p.full_name AS "patientFullName",
              p.dob AS "patientDob",
              p.phone AS "patientPhone",
              p.address AS "patientAddress",
              p.insurance_code AS "insuranceCode",
              p.insurance_rate AS "insuranceRate",
              du.full_name AS "doctorName",
              s.name AS "specialtyName",
              cu.full_name AS "cashierName"
       FROM invoices i
       JOIN appointments a ON a.id = i.appointment_id
       JOIN patients p ON p.id = a.patient_id
       LEFT JOIN doctors d ON d.id = a.doctor_id
       LEFT JOIN users du ON du.id = d.user_id
       LEFT JOIN specialties s ON s.id = d.specialty_id
       LEFT JOIN users cu ON cu.id = i.cashier_id
       WHERE i.id = $1`,
      [id],
    );

    if (!rows || rows.length === 0) {
      throw AppError.notFound(ErrorCodes.INVOICE_NOT_FOUND, 'Không tìm thấy hóa đơn');
    }

    const row = rows[0];
    this.ownershipService.assertPatientAccess(currentUser, row.patientId);

    const details = await this.invoiceDetailRepo.find({
      where: { invoiceId: id },
    });

    const formattedDob = row.patientDob ? this.formatDateInVietnam(row.patientDob) : null;

    return {
      id: row.id,
      invoiceCode: row.invoiceCode,
      appointmentId: row.appointmentId,
      status: row.status,
      subtotal: Number(row.subtotal),
      insuranceAmount: Number(row.insuranceAmount),
      totalAmount: Number(row.totalAmount),
      paymentMethod: row.paymentMethod,
      paidAt: row.paidAt,
      cashierId: row.cashierId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      details,
      patient: {
        id: row.patientId,
        patientCode: row.patientCode,
        fullName: row.patientFullName,
        dob: formattedDob,
        phone: row.patientPhone,
        address: row.patientAddress,
        insuranceCode: row.insuranceCode,
        insuranceRate: Number(row.insuranceRate ?? 0),
      },
      doctorName: row.doctorName,
      specialtyName: row.specialtyName,
      cashierName: row.cashierName,
    };
  }

  async pay(id: string, dto: PayInvoiceDto, cashierId: string): Promise<Invoice> {
    return this.dataSource.transaction(async (manager) => {
      const invRepo = manager.getRepository(Invoice);
      const invoice = await invRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!invoice) {
        throw AppError.notFound(ErrorCodes.INVOICE_NOT_FOUND, 'Không tìm thấy hóa đơn');
      }

      assertInvoiceTransition(invoice.status, InvoiceStatus.Paid);

      if (Number(dto.amount) !== Number(invoice.totalAmount)) {
        throw AppError.badRequest(
          ErrorCodes.INVOICE_AMOUNT_MISMATCH,
          `Số tiền thanh toán (${dto.amount}) phải khớp tổng tiền hóa đơn (${invoice.totalAmount})`,
        );
      }

      invoice.status = InvoiceStatus.Paid;
      invoice.paymentMethod = dto.method;
      invoice.paidAt = new Date();
      invoice.cashierId = cashierId;

      return invRepo.save(invoice);
    });
  }

  async cancel(id: string, dto: CancelInvoiceDto): Promise<CancelInvoiceResult> {
    return this.dataSource.transaction(async (manager) => {
      const invRepo = manager.getRepository(Invoice);
      const invoice = await invRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!invoice) {
        throw AppError.notFound(ErrorCodes.INVOICE_NOT_FOUND, 'Không tìm thấy hóa đơn');
      }

      assertInvoiceTransition(invoice.status, InvoiceStatus.Cancelled);

      const reason = dto.reason.trim();
      if (!reason) {
        throw AppError.badRequest(ErrorCodes.VALIDATION_ERROR, 'Bắt buộc nhập lý do hủy hóa đơn');
      }
      invoice.status = InvoiceStatus.Cancelled;

      const cancelledInvoice = await invRepo.save(invoice);
      let replacementInvoice: Invoice | null = null;

      if (dto.dropMedicines) {
        const prescriptionRows: Array<{ id: string }> = await manager.query(
          `SELECT pr.id
           FROM prescriptions pr
           JOIN medical_records mr ON mr.id = pr.medical_record_id
           WHERE mr.appointment_id = $1 AND pr.status = $2
           LIMIT 1`,
          [invoice.appointmentId, PrescriptionStatus.Issued],
        );

        if (prescriptionRows && prescriptionRows.length > 0) {
          await this.prescriptionsService.cancel(prescriptionRows[0].id, manager, reason);
        }

        replacementInvoice = await this.createForVisit(invoice.appointmentId, manager, {
          excludeMedicines: true,
        });
      }

      return {
        cancelledInvoice,
        cancelReason: reason,
        replacementInvoice,
      };
    });
  }

  async getRevenueReport(query: DateRangeDto): Promise<RevenueReportResult> {
    const todayStr = this.formatDateInVietnam(new Date());
    const defaultFrom = `${todayStr.slice(0, 7)}-01`;
    const from = query.from ? query.from.slice(0, 10) : defaultFrom;
    const to = query.to ? query.to.slice(0, 10) : todayStr;

    if (from > to) {
      throw AppError.badRequest(
        ErrorCodes.INVALID_DATE_RANGE,
        'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc',
      );
    }

    const dailyRows: Array<{
      date: string | Date;
      invoiceCount: string | number;
      subtotal: string | number;
      insuranceAmount: string | number;
      totalAmount: string | number;
    }> = await this.dataSource.query(
      `SELECT (i.paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS "date",
              COUNT(*)::int AS "invoiceCount",
              COALESCE(SUM(i.subtotal), 0) AS "subtotal",
              COALESCE(SUM(i.insurance_amount), 0) AS "insuranceAmount",
              COALESCE(SUM(i.total_amount), 0) AS "totalAmount"
       FROM invoices i
       WHERE i.status = $1
         AND i.paid_at IS NOT NULL
         AND (i.paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date
       GROUP BY 1
       ORDER BY 1 ASC`,
      [InvoiceStatus.Paid, from, to],
    );

    const typeRows: Array<{
      date: string | Date;
      itemType: InvoiceItemType;
      amount: string | number;
    }> = await this.dataSource.query(
      `SELECT (i.paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS "date",
              d.item_type AS "itemType",
              COALESCE(SUM(d.amount), 0) AS "amount"
       FROM invoices i
       JOIN invoice_details d ON d.invoice_id = i.id
       WHERE i.status = $1
         AND i.paid_at IS NOT NULL
         AND (i.paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date
       GROUP BY 1, 2
       ORDER BY 1 ASC`,
      [InvoiceStatus.Paid, from, to],
    );

    const typeMap = new Map<string, RevenueByType>();
    for (const row of typeRows) {
      const dateKey = this.formatDateInVietnam(row.date);
      const bucket = typeMap.get(dateKey) ?? {
        consultation: 0,
        service: 0,
        medicine: 0,
      };
      const val = Number(row.amount);
      if (row.itemType === InvoiceItemType.Consultation) {
        bucket.consultation += val;
      } else if (row.itemType === InvoiceItemType.Service) {
        bucket.service += val;
      } else if (row.itemType === InvoiceItemType.Medicine) {
        bucket.medicine += val;
      }
      typeMap.set(dateKey, bucket);
    }

    const daily: DailyRevenueItem[] = dailyRows.map((row) => {
      const dateStr = this.formatDateInVietnam(row.date);
      const byType = typeMap.get(dateStr) ?? {
        consultation: 0,
        service: 0,
        medicine: 0,
      };
      return {
        date: dateStr,
        invoiceCount: Number(row.invoiceCount),
        subtotal: Number(row.subtotal),
        insuranceAmount: Number(row.insuranceAmount),
        totalAmount: Number(row.totalAmount),
        byType,
      };
    });

    const summary = daily.reduce(
      (acc, item) => ({
        invoiceCount: acc.invoiceCount + item.invoiceCount,
        subtotal: acc.subtotal + item.subtotal,
        insuranceAmount: acc.insuranceAmount + item.insuranceAmount,
        totalAmount: acc.totalAmount + item.totalAmount,
        byType: {
          consultation: acc.byType.consultation + item.byType.consultation,
          service: acc.byType.service + item.byType.service,
          medicine: acc.byType.medicine + item.byType.medicine,
        },
      }),
      {
        invoiceCount: 0,
        subtotal: 0,
        insuranceAmount: 0,
        totalAmount: 0,
        byType: { consultation: 0, service: 0, medicine: 0 },
      },
    );

    return {
      from,
      to,
      summary,
      daily,
    };
  }
}
