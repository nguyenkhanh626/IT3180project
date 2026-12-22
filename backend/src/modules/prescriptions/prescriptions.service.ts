import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { InvoiceStatus, MedicalRecordStatus, PrescriptionStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { OwnershipService } from '../../common/services/ownership.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { Doctor } from '../doctors/entities/doctor.entity';
import { InvoicesService } from '../invoices/invoices.service';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { MedicinesService } from '../medicines/medicines.service';
import { QueryPrescriptionsDto } from './dto/query-prescriptions.dto';
import { UpsertPrescriptionDto, UpsertPrescriptionItemDto } from './dto/upsert-prescription.dto';
import { PrescriptionDetail } from './entities/prescription-detail.entity';
import { Prescription } from './entities/prescription.entity';
import { assertPrescriptionTransition } from './prescription-state';

export interface PrescriptionStockWarning {
  medicineId: string;
  medicineName: string;
  available: number;
  requested: number;
}

export interface PrescriptionItemResult {
  id: string;
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  dosage: string | null;
  usageNote: string | null;
  instruction: string | null;
  availableStock: number;
}

export interface UpsertPrescriptionResult {
  prescription: {
    id: string;
    medicalRecordId: string;
    doctorId: string | null;
    status: PrescriptionStatus;
    note: string | null;
    issuedAt: Date | null;
    dispensedBy: string | null;
    dispensedAt: Date | null;
    cancelReason: string | null;
    createdAt: Date;
    updatedAt: Date;
    items: PrescriptionItemResult[];
    details: PrescriptionItemResult[];
  };
  warnings: PrescriptionStockWarning[];
}

export interface PrescriptionListItemResult {
  id: string;
  medicalRecordId: string;
  appointmentId: string;
  status: PrescriptionStatus;
  isPaid: boolean;
  invoiceStatus: InvoiceStatus | null;
  note: string | null;
  issuedAt: Date | null;
  dispensedAt: Date | null;
  createdAt: Date;
  itemCount: number;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    phone: string | null;
  };
  doctorName: string | null;
}

export interface PaginatedPrescriptionsResult {
  data: PrescriptionListItemResult[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface PrescriptionDetailResponse {
  id: string;
  medicalRecordId: string;
  appointmentId: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  doctorId: string | null;
  doctorName: string | null;
  status: PrescriptionStatus;
  isPaid: boolean;
  invoiceStatus: InvoiceStatus | null;
  note: string | null;
  issuedAt: Date | null;
  dispensedBy: string | null;
  dispensedAt: Date | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: PrescriptionItemResult[];
  details: PrescriptionItemResult[];
}

function buildUsageNote(item: UpsertPrescriptionItemDto): string | null {
  const parts: string[] = [];
  if (item.frequency?.trim()) {
    parts.push(item.frequency.trim());
  }
  if (item.durationDays) {
    parts.push(`${item.durationDays} ngày`);
  }
  if (item.instruction?.trim()) {
    parts.push(item.instruction.trim());
  }
  if (parts.length > 0) {
    return parts.join(' · ');
  }
  return item.usageNote?.trim() || null;
}

@Injectable()
export class PrescriptionsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Prescription)
    private readonly prescriptionRepo: Repository<Prescription>,
    @InjectRepository(PrescriptionDetail)
    private readonly detailRepo: Repository<PrescriptionDetail>,
    private readonly medicinesService: MedicinesService,
    @Inject(forwardRef(() => InvoicesService))
    private readonly invoicesService: InvoicesService,
    private readonly ownershipService: OwnershipService,
  ) {}

  /**
   * Kê đơn / lưu nháp đơn thuốc cho bệnh án (TV4-03, BR-15).
   */
  async upsertForMedicalRecord(
    medicalRecordId: string,
    dto: UpsertPrescriptionDto,
    currentUser: AuthUser,
  ): Promise<UpsertPrescriptionResult> {
    return this.dataSource.transaction(async (manager) => {
      const doctorRepo = manager.getRepository(Doctor);
      const recordRepo = manager.getRepository(MedicalRecord);
      const medRepo = manager.getRepository(Medicine);
      const presRepo = manager.getRepository(Prescription);
      const detailRepo = manager.getRepository(PrescriptionDetail);

      const doctor = await doctorRepo.findOne({ where: { userId: currentUser.id } });
      if (!doctor) {
        throw AppError.forbidden(
          ErrorCodes.DOCTOR_NOT_FOUND,
          'Tài khoản chưa được liên kết với hồ sơ bác sĩ.',
        );
      }

      const record = await recordRepo.findOne({ where: { id: medicalRecordId } });
      if (!record) {
        throw AppError.notFound(ErrorCodes.MEDICAL_RECORD_NOT_FOUND, 'Không tìm thấy bệnh án.');
      }

      if (record.doctorId !== doctor.id) {
        throw AppError.forbidden(
          ErrorCodes.FORBIDDEN,
          'Bạn không có quyền kê đơn cho bệnh án của bác sĩ khác.',
        );
      }

      if (record.status === MedicalRecordStatus.Finalized) {
        throw AppError.conflict(
          ErrorCodes.RECORD_LOCKED,
          'Bệnh án đã chốt và khóa, không thể chỉnh sửa đơn thuốc.',
        );
      }

      const items = dto.items ?? [];
      const seenMedicineIds = new Set<string>();
      for (const item of items) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          throw AppError.badRequest(
            ErrorCodes.VALIDATION_ERROR,
            'Số lượng thuốc phải là số nguyên lớn hơn 0.',
          );
        }
        if (seenMedicineIds.has(item.medicineId)) {
          throw AppError.badRequest(
            ErrorCodes.DUPLICATE_MEDICINE_IN_PRESCRIPTION,
            'Không được kê trùng cùng một loại thuốc trong một đơn.',
          );
        }
        seenMedicineIds.add(item.medicineId);
      }

      const medicineIds = Array.from(seenMedicineIds);
      const medicines =
        medicineIds.length > 0 ? await medRepo.find({ where: { id: In(medicineIds) } }) : [];
      const medicineMap = new Map(medicines.map((m) => [m.id, m]));

      for (const medId of medicineIds) {
        const med = medicineMap.get(medId);
        if (!med) {
          throw AppError.notFound(ErrorCodes.MEDICINE_NOT_FOUND, `Không tìm thấy thuốc ${medId}.`);
        }
        if (!med.isActive) {
          throw AppError.badRequest(
            ErrorCodes.VALIDATION_ERROR,
            `Thuốc "${med.name}" đã ngừng kinh doanh.`,
          );
        }
      }

      let prescription = await presRepo.findOne({ where: { medicalRecordId } });
      if (prescription) {
        if (prescription.status !== PrescriptionStatus.Draft) {
          throw AppError.conflict(
            ErrorCodes.INVALID_TRANSITION,
            `Chỉ được chỉnh sửa đơn thuốc ở trạng thái nháp (hiện tại: ${prescription.status}).`,
          );
        }
        if (dto.note !== undefined) {
          prescription.note = dto.note?.trim() || null;
          prescription = await presRepo.save(prescription);
        }
      } else {
        prescription = await presRepo.save(
          presRepo.create({
            medicalRecordId,
            doctorId: doctor.id,
            status: PrescriptionStatus.Draft,
            note: dto.note?.trim() || null,
          }),
        );
      }

      await detailRepo.delete({ prescriptionId: prescription.id });

      const savedDetails: PrescriptionDetail[] = [];
      if (items.length > 0) {
        const detailEntities = items.map((item) => {
          const med = medicineMap.get(item.medicineId)!;
          return detailRepo.create({
            prescriptionId: prescription.id,
            medicineId: item.medicineId,
            quantity: item.quantity,
            dosage: item.dosage?.trim() || null,
            usageNote: buildUsageNote(item),
            unitPrice: Number(med.price),
          });
        });
        const inserted = await detailRepo.save(detailEntities);
        savedDetails.push(...inserted);
      }

      const stockMap = await this.medicinesService.getAvailableStock(medicineIds, manager);
      const warnings: PrescriptionStockWarning[] = [];

      const responseItems: PrescriptionItemResult[] = savedDetails.map((detail) => {
        const med = medicineMap.get(detail.medicineId)!;
        const available = stockMap.get(detail.medicineId) ?? 0;
        if (available < detail.quantity) {
          warnings.push({
            medicineId: detail.medicineId,
            medicineName: med.name,
            available,
            requested: detail.quantity,
          });
        }

        return {
          id: detail.id,
          medicineId: detail.medicineId,
          medicineCode: med.code,
          medicineName: med.name,
          unit: med.unit,
          quantity: detail.quantity,
          unitPrice: Number(detail.unitPrice),
          dosage: detail.dosage,
          usageNote: detail.usageNote,
          instruction: detail.usageNote,
          availableStock: available,
        };
      });

      return {
        prescription: {
          id: prescription.id,
          medicalRecordId: prescription.medicalRecordId,
          doctorId: prescription.doctorId,
          status: prescription.status,
          note: prescription.note,
          issuedAt: prescription.issuedAt,
          dispensedBy: prescription.dispensedBy,
          dispensedAt: prescription.dispensedAt,
          cancelReason: prescription.cancelReason,
          createdAt: prescription.createdAt,
          updatedAt: prescription.updatedAt,
          items: responseItems,
          details: responseItems,
        },
        warnings,
      };
    });
  }

  /**
   * Chốt đơn thuốc cùng transaction chốt bệnh án (TV4-04).
   */
  async finalizeForMedicalRecord(
    medicalRecordId: string,
    manager: EntityManager,
  ): Promise<Prescription | null> {
    const presRepo = manager.getRepository(Prescription);
    const detailRepo = manager.getRepository(PrescriptionDetail);

    const prescription = await presRepo.findOne({ where: { medicalRecordId } });
    if (!prescription) {
      return null;
    }

    const itemCount = await detailRepo.count({ where: { prescriptionId: prescription.id } });
    if (itemCount === 0) {
      await presRepo.delete({ id: prescription.id });
      return null;
    }

    assertPrescriptionTransition(prescription.status, PrescriptionStatus.Issued);
    prescription.status = PrescriptionStatus.Issued;
    prescription.issuedAt = new Date();
    return presRepo.save(prescription);
  }

  /**
   * Danh sách đơn thuốc cho dược sĩ (TV4-05):
   * kèm tên/mã bệnh nhân, bác sĩ, số dòng thuốc, isPaid (gọi InvoicesService.isPaid) và invoiceStatus.
   */
  async findAll(query: QueryPrescriptionsDto): Promise<PaginatedPrescriptionsResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.status) {
      params.push(query.status);
      conditions.push(`pr.status = $${params.length}`);
    }

    if (query.date) {
      params.push(query.date.slice(0, 10));
      conditions.push(
        `(COALESCE(pr.issued_at, pr.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = $${params.length}::date`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows: Array<{ total: string | number }> = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total
       FROM prescriptions pr
       ${whereClause}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const rows: Array<{
      id: string;
      medicalRecordId: string;
      appointmentId: string;
      status: PrescriptionStatus;
      note: string | null;
      issuedAt: Date | null;
      dispensedAt: Date | null;
      createdAt: Date;
      itemCount: string | number;
      patientId: string;
      patientCode: string;
      patientFullName: string;
      patientPhone: string | null;
      doctorName: string | null;
      latestInvoiceStatus: InvoiceStatus | null;
    }> = await this.dataSource.query(
      `SELECT pr.id,
              pr.medical_record_id AS "medicalRecordId",
              mr.appointment_id AS "appointmentId",
              pr.status,
              pr.note,
              pr.issued_at AS "issuedAt",
              pr.dispensed_at AS "dispensedAt",
              pr.created_at AS "createdAt",
              COUNT(pd.id)::int AS "itemCount",
              p.id AS "patientId",
              p.patient_code AS "patientCode",
              p.full_name AS "patientFullName",
              p.phone AS "patientPhone",
              du.full_name AS "doctorName",
              (
                SELECT i.status
                FROM invoices i
                WHERE i.appointment_id = mr.appointment_id
                ORDER BY i.created_at DESC
                LIMIT 1
              ) AS "latestInvoiceStatus"
       FROM prescriptions pr
       JOIN medical_records mr ON mr.id = pr.medical_record_id
       JOIN patients p ON p.id = mr.patient_id
       LEFT JOIN doctors d ON d.id = COALESCE(pr.doctor_id, mr.doctor_id)
       LEFT JOIN users du ON du.id = d.user_id
       LEFT JOIN prescription_details pd ON pd.prescription_id = pr.id
       ${whereClause}
       GROUP BY pr.id, mr.appointment_id, p.id, p.patient_code, p.full_name, p.phone, du.full_name
       ORDER BY COALESCE(pr.issued_at, pr.created_at) DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      listParams,
    );

    const data: PrescriptionListItemResult[] = await Promise.all(
      (rows ?? []).map(async (row) => {
        const isPaid = await this.invoicesService.isPaid(row.appointmentId);
        const invoiceStatus: InvoiceStatus | null = isPaid
          ? InvoiceStatus.Paid
          : row.latestInvoiceStatus;

        return {
          id: row.id,
          medicalRecordId: row.medicalRecordId,
          appointmentId: row.appointmentId,
          status: row.status,
          isPaid,
          invoiceStatus,
          note: row.note,
          issuedAt: row.issuedAt,
          dispensedAt: row.dispensedAt,
          createdAt: row.createdAt,
          itemCount: Number(row.itemCount ?? 0),
          patient: {
            id: row.patientId,
            patientCode: row.patientCode,
            fullName: row.patientFullName,
            phone: row.patientPhone,
          },
          doctorName: row.doctorName,
        };
      }),
    );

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

  /**
   * Chi tiết đơn thuốc cho dược sĩ, bác sĩ và bệnh nhân chủ sở hữu (TV4-05, BR-16).
   */
  async findOne(id: string, currentUser: AuthUser): Promise<PrescriptionDetailResponse> {
    const rows: Array<{
      id: string;
      medicalRecordId: string;
      appointmentId: string;
      patientId: string;
      patientCode: string;
      patientName: string;
      doctorId: string | null;
      doctorName: string | null;
      status: PrescriptionStatus;
      note: string | null;
      issuedAt: Date | null;
      dispensedBy: string | null;
      dispensedAt: Date | null;
      cancelReason: string | null;
      createdAt: Date;
      updatedAt: Date;
      latestInvoiceStatus: InvoiceStatus | null;
    }> = await this.dataSource.query(
      `SELECT pr.id,
              pr.medical_record_id AS "medicalRecordId",
              mr.appointment_id AS "appointmentId",
              p.id AS "patientId",
              p.patient_code AS "patientCode",
              p.full_name AS "patientName",
              pr.doctor_id AS "doctorId",
              du.full_name AS "doctorName",
              pr.status,
              pr.note,
              pr.issued_at AS "issuedAt",
              pr.dispensed_by AS "dispensedBy",
              pr.dispensed_at AS "dispensedAt",
              pr.cancel_reason AS "cancelReason",
              pr.created_at AS "createdAt",
              pr.updated_at AS "updatedAt",
              (
                SELECT i.status
                FROM invoices i
                WHERE i.appointment_id = mr.appointment_id
                ORDER BY i.created_at DESC
                LIMIT 1
              ) AS "latestInvoiceStatus"
       FROM prescriptions pr
       JOIN medical_records mr ON mr.id = pr.medical_record_id
       JOIN patients p ON p.id = mr.patient_id
       LEFT JOIN doctors d ON d.id = COALESCE(pr.doctor_id, mr.doctor_id)
       LEFT JOIN users du ON du.id = d.user_id
       WHERE pr.id = $1
       LIMIT 1`,
      [id],
    );

    if (!rows || rows.length === 0) {
      throw AppError.notFound(ErrorCodes.PRESCRIPTION_NOT_FOUND, 'Không tìm thấy đơn thuốc.');
    }

    const row = rows[0];
    this.ownershipService.assertPatientAccess(currentUser, row.patientId);

    const itemRows: Array<{
      id: string;
      medicineId: string;
      medicineCode: string;
      medicineName: string;
      unit: string;
      quantity: number | string;
      unitPrice: number | string;
      dosage: string | null;
      usageNote: string | null;
    }> = await this.dataSource.query(
      `SELECT pd.id,
              pd.medicine_id AS "medicineId",
              m.code AS "medicineCode",
              m.name AS "medicineName",
              m.unit,
              pd.quantity,
              pd.unit_price AS "unitPrice",
              pd.dosage,
              pd.usage_note AS "usageNote"
       FROM prescription_details pd
       JOIN medicines m ON m.id = pd.medicine_id
       WHERE pd.prescription_id = $1
       ORDER BY pd.created_at ASC, m.name ASC`,
      [id],
    );

    const medicineIds = (itemRows ?? []).map((item) => item.medicineId);
    const [stockMap, isPaid] = await Promise.all([
      this.medicinesService.getAvailableStock(medicineIds),
      this.invoicesService.isPaid(row.appointmentId),
    ]);

    const items: PrescriptionItemResult[] = (itemRows ?? []).map((item) => ({
      id: item.id,
      medicineId: item.medicineId,
      medicineCode: item.medicineCode,
      medicineName: item.medicineName,
      unit: item.unit,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      dosage: item.dosage,
      usageNote: item.usageNote,
      instruction: item.usageNote,
      availableStock: stockMap.get(item.medicineId) ?? 0,
    }));

    return {
      id: row.id,
      medicalRecordId: row.medicalRecordId,
      appointmentId: row.appointmentId,
      patientId: row.patientId,
      patientCode: row.patientCode,
      patientName: row.patientName,
      doctorId: row.doctorId,
      doctorName: row.doctorName,
      status: row.status,
      isPaid,
      invoiceStatus: isPaid ? InvoiceStatus.Paid : row.latestInvoiceStatus,
      note: row.note,
      issuedAt: row.issuedAt,
      dispensedBy: row.dispensedBy,
      dispensedAt: row.dispensedAt,
      cancelReason: row.cancelReason,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      items,
      details: items,
    };
  }

  /**
   * Export cho TV5 (InventoryService.dispensePrescription):
   * chuyển trạng thái đơn thuốc issued -> dispensed trong transaction của dược sĩ.
   */
  async markDispensed(
    id: string,
    pharmacistId: string,
    manager: EntityManager,
  ): Promise<Prescription> {
    const repo = manager.getRepository(Prescription);
    const prescription = await repo.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });

    if (!prescription) {
      throw AppError.notFound(ErrorCodes.PRESCRIPTION_NOT_FOUND, 'Không tìm thấy đơn thuốc.');
    }

    assertPrescriptionTransition(prescription.status, PrescriptionStatus.Dispensed);

    prescription.status = PrescriptionStatus.Dispensed;
    prescription.dispensedBy = pharmacistId;
    prescription.dispensedAt = new Date();
    return repo.save(prescription);
  }

  /**
   * Export cho TV3 (InvoicesService.cancel):
   * chuyển trạng thái đơn thuốc issued -> cancelled khi hủy hóa đơn bỏ phần thuốc.
   */
  async cancel(id: string, manager: EntityManager, reason?: string): Promise<Prescription> {
    const repo = manager.getRepository(Prescription);
    const prescription = await repo.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });

    if (!prescription) {
      throw AppError.notFound(ErrorCodes.PRESCRIPTION_NOT_FOUND, 'Không tìm thấy đơn thuốc.');
    }

    assertPrescriptionTransition(prescription.status, PrescriptionStatus.Cancelled);

    prescription.status = PrescriptionStatus.Cancelled;
    prescription.cancelReason = reason?.trim() || null;
    return repo.save(prescription);
  }
}
