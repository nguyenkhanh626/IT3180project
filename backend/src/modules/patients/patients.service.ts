import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { InsuranceRate, InvoiceStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { CounterService } from '../../common/services/counter.service';
import { OwnershipService } from '../../common/services/ownership.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CreatePatientDto } from './dto/create-patient.dto';
import { QueryPatientsDto } from './dto/query-patients.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { getTodayVietnamDateString } from './dto/validators/is-not-future-date.validator';
import { Patient } from './entities/patient.entity';

export interface PaginatedPatientsResult {
  data: Patient[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface PatientHistoryItem {
  appointmentId: string;
  appointmentDate: string;
  doctorId: string;
  doctorName: string;
  specialtyId: string;
  specialtyName: string;
  icd10Code: string | null;
  icd10Name: string | null;
  conclusion: string | null;
  invoiceStatus: InvoiceStatus | null;
  invoiceTotalAmount: number | null;
  medicalRecordId: string | null;
  prescriptionId: string | null;
  invoiceId: string | null;
}

@Injectable()
export class PatientsService {
  constructor(
    @InjectRepository(Patient)
    private readonly patientRepo: Repository<Patient>,
    private readonly counterService: CounterService,
    private readonly ownershipService: OwnershipService,
    private readonly dataSource: DataSource,
  ) {}

  private getRepository(manager?: EntityManager): Repository<Patient> {
    return manager ? manager.getRepository(Patient) : this.patientRepo;
  }

  private isPostgresUniqueViolation(err: unknown): boolean {
    if (!err || typeof err !== 'object') {
      return false;
    }
    const candidate = err as { code?: unknown; driverError?: { code?: unknown } };
    return candidate.driverError?.code === '23505' || candidate.code === '23505';
  }

  private formatPatientCode(todayStr: string, sequence: number): string {
    const compactDate = todayStr.replace(/-/g, '');
    const paddedSeq = String(sequence).padStart(4, '0');
    return `BN-${compactDate}-${paddedSeq}`;
  }

  private escapeLikePattern(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  async create(
    dto: CreatePatientDto,
    manager?: EntityManager,
    userId?: string | null,
  ): Promise<Patient> {
    const repo = this.getRepository(manager);
    const todayStr = getTodayVietnamDateString();
    const seq = await this.counterService.next('patient_code', todayStr, manager);
    const patientCode = this.formatPatientCode(todayStr, seq);

    const entity = repo.create({
      ...dto,
      patientCode,
      userId: userId ?? null,
      insuranceRate: dto.insuranceRate ?? InsuranceRate.None,
      insuranceExpiry: dto.insuranceExpiry ?? null,
    });

    try {
      return await repo.save(entity);
    } catch (err) {
      if (this.isPostgresUniqueViolation(err)) {
        throw AppError.conflict(ErrorCodes.DUPLICATE_ID_CARD, 'Số CCCD đã tồn tại trong hệ thống');
      }
      throw err;
    }
  }

  async update(id: string, dto: UpdatePatientDto): Promise<Patient> {
    const existing = await this.patientRepo.findOne({ where: { id } });
    if (!existing) {
      throw AppError.notFound(ErrorCodes.PATIENT_NOT_FOUND, 'Không tìm thấy hồ sơ bệnh nhân');
    }

    const definedUpdates = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    const merged = this.patientRepo.merge(existing, definedUpdates);

    try {
      return await this.patientRepo.save(merged);
    } catch (err) {
      if (this.isPostgresUniqueViolation(err)) {
        throw AppError.conflict(ErrorCodes.DUPLICATE_ID_CARD, 'Số CCCD đã tồn tại trong hệ thống');
      }
      throw err;
    }
  }

  async findAll(query: QueryPatientsDto): Promise<PaginatedPatientsResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.patientRepo.createQueryBuilder('p');

    const trimmedQ = query.q?.trim();
    if (trimmedQ) {
      const escapedQ = this.escapeLikePattern(trimmedQ);
      qb.where(
        "unaccent(p.full_name) ILIKE unaccent(:qLike) ESCAPE '\\' OR p.phone ILIKE :qLike ESCAPE '\\' OR p.id_card ILIKE :qLike ESCAPE '\\' OR p.patient_code ILIKE :qLike ESCAPE '\\'",
        { qLike: `%${escapedQ}%` },
      );
    }

    qb.orderBy('p.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();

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

  async findOne(id: string, currentUser: AuthUser): Promise<Patient> {
    this.ownershipService.assertPatientAccess(currentUser, id);

    const patient = await this.patientRepo.findOne({ where: { id } });
    if (!patient) {
      throw AppError.notFound(ErrorCodes.PATIENT_NOT_FOUND, 'Không tìm thấy hồ sơ bệnh nhân');
    }
    return patient;
  }

  async findByUserId(userId: string, manager?: EntityManager): Promise<Patient | null> {
    const repo = this.getRepository(manager);
    return repo.findOne({ where: { userId } });
  }

  async findOrCreate(dto: CreatePatientDto, manager?: EntityManager): Promise<Patient> {
    const repo = this.getRepository(manager);
    const existing = await repo.findOne({ where: { idCard: dto.idCard } });
    if (existing) {
      return existing;
    }

    try {
      return await this.create(dto, manager);
    } catch (err) {
      if (!manager && err instanceof AppError && err.code === ErrorCodes.DUPLICATE_ID_CARD) {
        const raced = await this.patientRepo.findOne({
          where: { idCard: dto.idCard },
        });
        if (raced) {
          return raced;
        }
      }
      throw err;
    }
  }

  async getHistory(patientId: string, currentUser: AuthUser): Promise<PatientHistoryItem[]> {
    this.ownershipService.assertPatientAccess(currentUser, patientId);

    const patient = await this.patientRepo.findOne({ where: { id: patientId } });
    if (!patient) {
      throw AppError.notFound(ErrorCodes.PATIENT_NOT_FOUND, 'Không tìm thấy hồ sơ bệnh nhân');
    }

    const rows: Array<{
      appointmentId: string;
      appointmentDate: string | Date;
      doctorId: string;
      doctorName: string;
      specialtyId: string;
      specialtyName: string;
      icd10Code: string | null;
      icd10Name: string | null;
      conclusion: string | null;
      invoiceStatus: InvoiceStatus | null;
      invoiceTotalAmount: string | number | null;
      medicalRecordId: string | null;
      prescriptionId: string | null;
      invoiceId: string | null;
    }> = await this.dataSource.query(
      `SELECT a.id AS "appointmentId",
              a.appointment_date AS "appointmentDate",
              d.id AS "doctorId",
              du.full_name AS "doctorName",
              s.id AS "specialtyId",
              s.name AS "specialtyName",
              mr.icd10_code AS "icd10Code",
              icd.name_vi AS "icd10Name",
              mr.conclusion AS "conclusion",
              inv.status AS "invoiceStatus",
              inv.total_amount AS "invoiceTotalAmount",
              mr.id AS "medicalRecordId",
              pr.id AS "prescriptionId",
              inv.id AS "invoiceId"
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN users du ON du.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       LEFT JOIN medical_records mr ON mr.appointment_id = a.id
       LEFT JOIN icd10 icd ON icd.code = mr.icd10_code
       LEFT JOIN prescriptions pr ON pr.medical_record_id = mr.id AND pr.status != 'cancelled'
       LEFT JOIN LATERAL (
         SELECT id, status, total_amount
         FROM invoices
         WHERE appointment_id = a.id
         ORDER BY CASE status WHEN 'paid' THEN 1 WHEN 'issued' THEN 2 ELSE 3 END,
                  created_at DESC
         LIMIT 1
       ) inv ON true
       WHERE a.patient_id = $1 AND a.status = 'completed'
       ORDER BY a.appointment_date DESC, a.created_at DESC`,
      [patientId],
    );

    return rows.map((row) => ({
      appointmentId: row.appointmentId,
      appointmentDate:
        row.appointmentDate instanceof Date
          ? new Intl.DateTimeFormat('en-CA', {
              timeZone: 'Asia/Ho_Chi_Minh',
            }).format(row.appointmentDate)
          : String(row.appointmentDate).slice(0, 10),
      doctorId: row.doctorId,
      doctorName: row.doctorName,
      specialtyId: row.specialtyId,
      specialtyName: row.specialtyName,
      icd10Code: row.icd10Code,
      icd10Name: row.icd10Name,
      conclusion: row.conclusion,
      invoiceStatus: row.invoiceStatus,
      invoiceTotalAmount:
        row.invoiceTotalAmount !== null && row.invoiceTotalAmount !== undefined
          ? Number(row.invoiceTotalAmount)
          : null,
      medicalRecordId: row.medicalRecordId,
      prescriptionId: row.prescriptionId,
      invoiceId: row.invoiceId,
    }));
  }
}
