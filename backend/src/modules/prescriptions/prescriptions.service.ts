import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { MedicalRecordStatus, PrescriptionStatus } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { AuthUser } from '../../common/types/auth-user.interface';
import { Doctor } from '../doctors/entities/doctor.entity';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { MedicinesService } from '../medicines/medicines.service';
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
  ) {}

  /**
   * Kê đơn / lưu nháp đơn thuốc cho bệnh án (TV4-03, BR-15).
   * - Tạo đơn draft nếu chưa có, thay thế toàn bộ chi tiết.
   * - Snapshot đơn giá hiện tại của thuốc (BR-15).
   * - Không cho trùng thuốc, số lượng > 0.
   * - Gọi MedicinesService.getAvailableStock và trả kèm warnings cho dòng thiếu hàng (vẫn cho lưu).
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
   * Chốt đơn thuốc cùng transaction chốt bệnh án (TV4-04):
   * - Có ít nhất 1 dòng thuốc -> draft -> issued, set issuedAt.
   * - Đơn rỗng (0 dòng) -> xóa bản ghi đơn thuốc.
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
}
