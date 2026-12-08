import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import {
  InventoryReferenceType,
  InventoryTransactionType,
  PrescriptionStatus,
} from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { InvoicesService } from '../invoices/invoices.service';
import { MedicineBatch } from '../medicines/entities/medicine-batch.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { ImportInventoryDto } from './dto/import-inventory.dto';
import { QueryTopMedicinesDto } from './dto/query-top-medicines.dto';
import { InventoryTransaction } from './entities/inventory-transaction.entity';
import { allocateFefo, FefoAllocationItem, toDateOnlyString } from './fefo-allocator';
import { classifyBatchExpiry } from './inventory-alerts';

export interface ImportedBatchSummary {
  medicineId: string;
  batchId: string;
  batchNo: string;
  expiryDate: string;
  quantityAdded: number;
  quantityRemaining: number;
  importPrice: number;
  mergedWithExisting: boolean;
}

export interface ImportInventoryResult {
  supplier: string | null;
  importedCount: number;
  items: ImportedBatchSummary[];
}

export interface DispensedBatchDetail {
  batchId: string;
  batchNo: string;
  expiryDate: string;
  qty: number;
}

export interface DispensedMedicineSummary {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  requestedQuantity: number;
  batches: DispensedBatchDetail[];
}

export interface DispensePrescriptionResult {
  prescriptionId: string;
  status: PrescriptionStatus;
  dispensedAt: Date;
  items: DispensedMedicineSummary[];
}

export interface BatchAlertItem {
  batchId: string;
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  batchNo: string;
  expiryDate: string;
  quantityRemaining: number;
  daysRemaining: number;
}

export interface LowStockAlertItem {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  minStock: number;
  availableStock: number;
  deficit: number;
}

export interface InventoryAlertsResult {
  nearExpiry: BatchAlertItem[];
  expired: BatchAlertItem[];
  lowStock: LowStockAlertItem[];
  summary: {
    nearExpiryCount: number;
    expiredCount: number;
    lowStockCount: number;
    totalAlerts: number;
  };
}

export interface TopMedicineReportItem {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  totalQuantity: number;
  totalRevenue: number;
}

export interface TopMedicinesReportResult {
  from: string;
  to: string;
  limit: number;
  items: TopMedicineReportItem[];
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Medicine)
    private readonly medicineRepo: Repository<Medicine>,
    @InjectRepository(MedicineBatch)
    private readonly batchRepo: Repository<MedicineBatch>,
    private readonly invoicesService: InvoicesService,
  ) {}

  async listBatchesByMedicine(medicineId: string): Promise<MedicineBatch[]> {
    const medicine = await this.medicineRepo.findOne({ where: { id: medicineId } });
    if (!medicine) {
      throw AppError.notFound(ErrorCodes.MEDICINE_NOT_FOUND, 'Không tìm thấy thuốc');
    }

    return this.batchRepo.find({
      where: { medicineId },
      order: { expiryDate: 'ASC', importedAt: 'ASC' },
    });
  }

  async importInventory(
    dto: ImportInventoryDto,
    pharmacistId: string,
  ): Promise<ImportInventoryResult> {
    const todayStr = toDateOnlyString(new Date());

    return this.dataSource.transaction(async (manager) => {
      const medRepo = manager.getRepository(Medicine);
      const batchRepo = manager.getRepository(MedicineBatch);
      const txRepo = manager.getRepository(InventoryTransaction);

      const medicineIds = Array.from(new Set(dto.items.map((item) => item.medicineId)));
      const foundMedicines = await medRepo.find({ where: { id: In(medicineIds) } });
      const foundIds = new Set(foundMedicines.map((m) => m.id));
      for (const id of medicineIds) {
        if (!foundIds.has(id)) {
          throw AppError.notFound(ErrorCodes.MEDICINE_NOT_FOUND, `Không tìm thấy thuốc ${id}`);
        }
      }

      const importedItems: ImportedBatchSummary[] = [];

      for (const item of dto.items) {
        const expiryDateStr = toDateOnlyString(item.expiryDate);
        if (expiryDateStr <= todayStr) {
          throw AppError.badRequest(
            ErrorCodes.BATCH_EXPIRED,
            `Hạn dùng lô ${item.batchNo} (${expiryDateStr}) phải sau ngày hôm nay`,
          );
        }

        const batchNo = item.batchNo.trim();
        const existingBatch = await batchRepo.findOne({
          where: { medicineId: item.medicineId, batchNo },
        });

        let savedBatch: MedicineBatch;
        let mergedWithExisting = false;

        if (existingBatch) {
          const existingExpiryStr = toDateOnlyString(existingBatch.expiryDate);
          if (existingExpiryStr !== expiryDateStr) {
            throw AppError.conflict(
              ErrorCodes.BATCH_EXPIRY_CONFLICT,
              `Số lô ${batchNo} đã tồn tại với hạn dùng ${existingExpiryStr}, không thể nhập hạn ${expiryDateStr}`,
            );
          }

          // Cong don ca quantityInitial va quantityRemaining de dam bao constraint quantity_remaining <= quantity_initial.
          existingBatch.quantityInitial += item.quantity;
          existingBatch.quantityRemaining += item.quantity;
          existingBatch.importPrice = item.importPrice;
          savedBatch = await batchRepo.save(existingBatch);
          mergedWithExisting = true;
        } else {
          const created = batchRepo.create({
            medicineId: item.medicineId,
            batchNo,
            expiryDate: expiryDateStr,
            importPrice: item.importPrice,
            quantityInitial: item.quantity,
            quantityRemaining: item.quantity,
          });
          savedBatch = await batchRepo.save(created);
        }

        await txRepo.save(
          txRepo.create({
            batchId: savedBatch.id,
            type: InventoryTransactionType.Import,
            quantity: item.quantity,
            referenceType: InventoryReferenceType.Manual,
            referenceId: null,
            createdBy: pharmacistId,
          }),
        );

        importedItems.push({
          medicineId: item.medicineId,
          batchId: savedBatch.id,
          batchNo: savedBatch.batchNo,
          expiryDate: expiryDateStr,
          quantityAdded: item.quantity,
          quantityRemaining: savedBatch.quantityRemaining,
          importPrice: Number(savedBatch.importPrice),
          mergedWithExisting,
        });
      }

      return {
        supplier: dto.supplier?.trim() || null,
        importedCount: importedItems.length,
        items: importedItems,
      };
    });
  }

  /**
   * Cấp phát thuốc theo thuật toán FEFO trong một transaction duy nhất (TV5-05, BR-11, BR-13).
   */
  async dispensePrescription(
    prescriptionId: string,
    pharmacistId: string,
  ): Promise<DispensePrescriptionResult> {
    const todayStr = toDateOnlyString(new Date());

    return this.dataSource.transaction(async (manager) => {
      const presRows: Array<{
        id: string;
        status: PrescriptionStatus;
        appointmentId: string;
      }> = await manager.query(
        `SELECT pr.id,
                pr.status,
                mr.appointment_id AS "appointmentId"
         FROM prescriptions pr
         JOIN medical_records mr ON mr.id = pr.medical_record_id
         WHERE pr.id = $1
         FOR UPDATE OF pr`,
        [prescriptionId],
      );

      if (!presRows || presRows.length === 0) {
        throw AppError.notFound(ErrorCodes.PRESCRIPTION_NOT_FOUND, 'Không tìm thấy đơn thuốc');
      }

      const prescription = presRows[0];
      if (prescription.status !== PrescriptionStatus.Issued) {
        throw AppError.conflict(
          ErrorCodes.INVALID_TRANSITION,
          `Đơn thuốc đang ở trạng thái "${prescription.status}", chỉ được phát khi ở trạng thái "issued"`,
        );
      }

      const paid = await this.invoicesService.isPaid(prescription.appointmentId, manager);
      if (!paid) {
        throw AppError.conflict(
          ErrorCodes.INVOICE_NOT_PAID,
          'Hóa đơn của lượt khám chưa được thanh toán, không thể phát thuốc',
        );
      }

      const detailRows: Array<{
        medicineId: string;
        medicineCode: string;
        medicineName: string;
        unit: string;
        quantity: number | string;
      }> = await manager.query(
        `SELECT pd.medicine_id AS "medicineId",
                m.code AS "medicineCode",
                m.name AS "medicineName",
                m.unit,
                pd.quantity
         FROM prescription_details pd
         JOIN medicines m ON m.id = pd.medicine_id
         WHERE pd.prescription_id = $1
         ORDER BY pd.medicine_id ASC`,
        [prescriptionId],
      );

      const txRepo = manager.getRepository(InventoryTransaction);
      const dispensedItems: DispensedMedicineSummary[] = [];

      for (const detail of detailRows ?? []) {
        const requestedQty = Number(detail.quantity);

        const lockedBatches: Array<{
          id: string;
          batchNo: string;
          expiryDate: string | Date;
          quantityRemaining: number | string;
          importedAt: string | Date;
        }> = await manager.query(
          `SELECT id,
                  batch_no AS "batchNo",
                  expiry_date AS "expiryDate",
                  quantity_remaining AS "quantityRemaining",
                  imported_at AS "importedAt"
           FROM medicine_batches
           WHERE medicine_id = $1
             AND expiry_date >= $2::date
             AND quantity_remaining > 0
           ORDER BY expiry_date ASC, imported_at ASC
           FOR UPDATE`,
          [detail.medicineId, todayStr],
        );

        const batchLookup = new Map(
          lockedBatches.map((b) => [
            b.id,
            {
              batchNo: b.batchNo,
              expiryDate: toDateOnlyString(b.expiryDate),
            },
          ]),
        );

        let allocations: FefoAllocationItem[];
        try {
          allocations = allocateFefo(
            lockedBatches.map((b) => ({
              id: b.id,
              expiryDate: b.expiryDate,
              quantityRemaining: Number(b.quantityRemaining),
              importedAt: b.importedAt,
            })),
            requestedQty,
            todayStr,
          );
        } catch (error) {
          if (error instanceof AppError && error.code === ErrorCodes.INSUFFICIENT_STOCK) {
            throw AppError.conflict(
              ErrorCodes.INSUFFICIENT_STOCK,
              `Thuốc "${detail.medicineName}": ${error.message}`,
            );
          }
          throw error;
        }

        const batchDetails: DispensedBatchDetail[] = [];

        for (const alloc of allocations) {
          await manager.query(
            `UPDATE medicine_batches
             SET quantity_remaining = quantity_remaining - $1,
                 updated_at = now()
             WHERE id = $2`,
            [alloc.qty, alloc.batchId],
          );

          await txRepo.save(
            txRepo.create({
              batchId: alloc.batchId,
              type: InventoryTransactionType.Dispense,
              quantity: -alloc.qty,
              referenceType: InventoryReferenceType.Prescription,
              referenceId: prescriptionId,
              createdBy: pharmacistId,
            }),
          );

          const meta = batchLookup.get(alloc.batchId);
          batchDetails.push({
            batchId: alloc.batchId,
            batchNo: meta?.batchNo ?? '',
            expiryDate: meta?.expiryDate ?? '',
            qty: alloc.qty,
          });
        }

        dispensedItems.push({
          medicineId: detail.medicineId,
          medicineCode: detail.medicineCode,
          medicineName: detail.medicineName,
          unit: detail.unit,
          requestedQuantity: requestedQty,
          batches: batchDetails,
        });
      }

      const dispensedAt = await this.markPrescriptionDispensed(
        prescriptionId,
        pharmacistId,
        manager,
      );

      return {
        prescriptionId,
        status: PrescriptionStatus.Dispensed,
        dispensedAt,
        items: dispensedItems,
      };
    });
  }

  // TODO: Khi TV4 merge PrescriptionsModule vào main, gọi trực tiếp PrescriptionsService.markDispensed(id, pharmacistId, manager).
  private async markPrescriptionDispensed(
    prescriptionId: string,
    pharmacistId: string,
    manager: EntityManager,
  ): Promise<Date> {
    const updated: Array<{ dispensedAt: Date }> = await manager.query(
      `UPDATE prescriptions
       SET status = $1,
           dispensed_by = $2,
           dispensed_at = now(),
           updated_at = now()
       WHERE id = $3 AND status = $4
       RETURNING dispensed_at AS "dispensedAt"`,
      [PrescriptionStatus.Dispensed, pharmacistId, prescriptionId, PrescriptionStatus.Issued],
    );

    if (!updated || updated.length === 0) {
      throw AppError.conflict(
        ErrorCodes.INVALID_TRANSITION,
        'Không thể cập nhật trạng thái đã phát cho đơn thuốc',
      );
    }

    return updated[0].dispensedAt;
  }

  async getInventoryAlerts(todayInput?: Date | string): Promise<InventoryAlertsResult> {
    const todayStr = toDateOnlyString(todayInput ?? new Date());

    const batchRows: Array<{
      batchId: string;
      medicineId: string;
      medicineCode: string;
      medicineName: string;
      unit: string;
      batchNo: string;
      expiryDate: string | Date;
      quantityRemaining: number | string;
    }> = await this.dataSource.query(
      `SELECT mb.id AS "batchId",
              m.id AS "medicineId",
              m.code AS "medicineCode",
              m.name AS "medicineName",
              m.unit,
              mb.batch_no AS "batchNo",
              mb.expiry_date AS "expiryDate",
              mb.quantity_remaining AS "quantityRemaining"
       FROM medicine_batches mb
       JOIN medicines m ON m.id = mb.medicine_id
       WHERE mb.quantity_remaining > 0
       ORDER BY mb.expiry_date ASC, m.name ASC`,
    );

    const nearExpiry: BatchAlertItem[] = [];
    const expired: BatchAlertItem[] = [];

    for (const row of batchRows ?? []) {
      const expiryDateStr = toDateOnlyString(row.expiryDate);
      const classification = classifyBatchExpiry(expiryDateStr, todayStr);
      if (classification.status === 'ok') {
        continue;
      }

      const alertItem: BatchAlertItem = {
        batchId: row.batchId,
        medicineId: row.medicineId,
        medicineCode: row.medicineCode,
        medicineName: row.medicineName,
        unit: row.unit,
        batchNo: row.batchNo,
        expiryDate: expiryDateStr,
        quantityRemaining: Number(row.quantityRemaining),
        daysRemaining: classification.daysRemaining,
      };

      if (classification.status === 'expired') {
        expired.push(alertItem);
      } else {
        nearExpiry.push(alertItem);
      }
    }

    const lowStockRows: Array<{
      medicineId: string;
      medicineCode: string;
      medicineName: string;
      unit: string;
      minStock: number | string;
      availableStock: number | string;
    }> = await this.dataSource.query(
      `SELECT m.id AS "medicineId",
              m.code AS "medicineCode",
              m.name AS "medicineName",
              m.unit,
              m.min_stock AS "minStock",
              COALESCE(SUM(mb.quantity_remaining), 0)::int AS "availableStock"
       FROM medicines m
       LEFT JOIN medicine_batches mb
         ON mb.medicine_id = m.id
        AND mb.quantity_remaining > 0
        AND mb.expiry_date >= $1::date
       WHERE m.is_active = true
         AND m.min_stock > 0
       GROUP BY m.id, m.code, m.name, m.unit, m.min_stock
       HAVING COALESCE(SUM(mb.quantity_remaining), 0) < m.min_stock
       ORDER BY (m.min_stock - COALESCE(SUM(mb.quantity_remaining), 0)) DESC, m.name ASC`,
      [todayStr],
    );

    const lowStock: LowStockAlertItem[] = (lowStockRows ?? []).map((row) => {
      const minStock = Number(row.minStock);
      const availableStock = Number(row.availableStock);
      return {
        medicineId: row.medicineId,
        medicineCode: row.medicineCode,
        medicineName: row.medicineName,
        unit: row.unit,
        minStock,
        availableStock,
        deficit: minStock - availableStock,
      };
    });

    return {
      nearExpiry,
      expired,
      lowStock,
      summary: {
        nearExpiryCount: nearExpiry.length,
        expiredCount: expired.length,
        lowStockCount: lowStock.length,
        totalAlerts: nearExpiry.length + expired.length + lowStock.length,
      },
    };
  }

  async getTopMedicinesReport(query: QueryTopMedicinesDto): Promise<TopMedicinesReportResult> {
    const todayStr = toDateOnlyString(new Date());
    const defaultFrom = `${todayStr.slice(0, 7)}-01`;
    const from = query.from ? query.from.slice(0, 10) : defaultFrom;
    const to = query.to ? query.to.slice(0, 10) : todayStr;
    const limit = query.limit ?? 10;

    if (from > to) {
      throw AppError.badRequest(
        ErrorCodes.INVALID_DATE_RANGE,
        'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc',
      );
    }

    const rows: Array<{
      medicineId: string;
      medicineCode: string;
      medicineName: string;
      unit: string;
      totalQuantity: number | string;
      totalRevenue: number | string;
    }> = await this.dataSource.query(
      `SELECT m.id AS "medicineId",
              m.code AS "medicineCode",
              m.name AS "medicineName",
              m.unit,
              COALESCE(SUM(-it.quantity), 0)::int AS "totalQuantity",
              COALESCE(SUM((-it.quantity) * COALESCE(pd.unit_price, m.price)), 0) AS "totalRevenue"
       FROM inventory_transactions it
       JOIN medicine_batches mb ON mb.id = it.batch_id
       JOIN medicines m ON m.id = mb.medicine_id
       LEFT JOIN prescription_details pd
         ON it.reference_type = $4
        AND pd.prescription_id = it.reference_id
        AND pd.medicine_id = m.id
       WHERE it.type = $1
         AND (it.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date
       GROUP BY m.id, m.code, m.name, m.unit
       ORDER BY "totalQuantity" DESC, "totalRevenue" DESC, m.name ASC
       LIMIT $5`,
      [InventoryTransactionType.Dispense, from, to, InventoryReferenceType.Prescription, limit],
    );

    return {
      from,
      to,
      limit,
      items: (rows ?? []).map((row) => ({
        medicineId: row.medicineId,
        medicineCode: row.medicineCode,
        medicineName: row.medicineName,
        unit: row.unit,
        totalQuantity: Number(row.totalQuantity),
        totalRevenue: Number(row.totalRevenue),
      })),
    };
  }
}
