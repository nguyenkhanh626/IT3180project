import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  InventoryReferenceType,
  InventoryTransactionType,
  PrescriptionStatus,
} from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { InvoicesService } from '../invoices/invoices.service';
import { MedicineBatch } from '../medicines/entities/medicine-batch.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { InventoryTransaction } from './entities/inventory-transaction.entity';
import { InventoryService } from './inventory.service';

describe('InventoryService (TV5-03, TV5-05, TV5-08, TV5-10)', () => {
  function addDays(base: Date, days: number): string {
    const vnStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(base);
    const [y, m, d] = vnStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  }

  function setupService() {
    const medRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
    };
    const batchRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((data: Partial<MedicineBatch>) => ({ ...data })),
      save: jest.fn(async (entity: Partial<MedicineBatch>) => ({
        id: entity.id ?? 'batch-new-1',
        ...entity,
      })),
    };
    const txRepo = {
      create: jest.fn((data: Partial<InventoryTransaction>) => ({ ...data })),
      save: jest.fn(async (entity: Partial<InventoryTransaction>) => ({
        id: entity.id ?? 'tx-1',
        ...entity,
      })),
    };

    const manager = {
      query: jest.fn(),
      getRepository: jest.fn((entity: unknown) => {
        if (entity === Medicine) return medRepo;
        if (entity === MedicineBatch) return batchRepo;
        if (entity === InventoryTransaction) return txRepo;
        throw new Error(`Unexpected repository: ${String(entity)}`);
      }),
    } as unknown as jest.Mocked<EntityManager>;

    const dataSource = {
      query: jest.fn(),
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<unknown>) => cb(manager)),
    } as unknown as jest.Mocked<DataSource>;

    const invoicesService = {
      isPaid: jest.fn(),
    } as unknown as jest.Mocked<InvoicesService>;

    const prescriptionsService = {
      markDispensed: jest.fn(),
    } as unknown as jest.Mocked<PrescriptionsService>;

    const service = new InventoryService(
      dataSource,
      medRepo as never,
      batchRepo as never,
      invoicesService,
      prescriptionsService,
    );

    return {
      service,
      medRepo,
      batchRepo,
      txRepo,
      manager,
      dataSource,
      invoicesService,
      prescriptionsService,
    };
  }

  describe('importInventory (TV5-03)', () => {
    it('creates new batch and import transaction when batchNo does not exist', async () => {
      const { service, medRepo, batchRepo, txRepo } = setupService();
      const futureDate = addDays(new Date(), 180);
      medRepo.find.mockResolvedValueOnce([{ id: 'med-1' }]);
      batchRepo.findOne.mockResolvedValueOnce(null);

      const res = await service.importInventory(
        {
          supplier: 'DHG Pharma',
          items: [
            {
              medicineId: 'med-1',
              batchNo: 'LOT-001',
              expiryDate: futureDate,
              quantity: 50,
              importPrice: 1200,
            },
          ],
        },
        'pharmacist-1',
      );

      expect(res.importedCount).toBe(1);
      expect(res.items[0].mergedWithExisting).toBe(false);
      expect(res.items[0].quantityRemaining).toBe(50);
      expect(txRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          type: InventoryTransactionType.Import,
          quantity: 50,
          referenceType: InventoryReferenceType.Manual,
          createdBy: 'pharmacist-1',
        }),
      );
    });

    it('merges quantityInitial and quantityRemaining when same batchNo has same expiryDate', async () => {
      const { service, medRepo, batchRepo } = setupService();
      const futureDate = addDays(new Date(), 180);
      medRepo.find.mockResolvedValueOnce([{ id: 'med-1' }]);
      batchRepo.findOne.mockResolvedValueOnce({
        id: 'batch-existing',
        medicineId: 'med-1',
        batchNo: 'LOT-001',
        expiryDate: futureDate,
        importPrice: 1000,
        quantityInitial: 40,
        quantityRemaining: 10,
      });

      const res = await service.importInventory(
        {
          items: [
            {
              medicineId: 'med-1',
              batchNo: 'LOT-001',
              expiryDate: futureDate,
              quantity: 25,
              importPrice: 1100,
            },
          ],
        },
        'pharmacist-1',
      );

      expect(res.items[0].mergedWithExisting).toBe(true);
      expect(res.items[0].quantityRemaining).toBe(35);
      expect(batchRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          quantityInitial: 65,
          quantityRemaining: 35,
          importPrice: 1100,
        }),
      );
    });

    it('throws 409 BATCH_EXPIRY_CONFLICT when existing batchNo has different expiryDate', async () => {
      const { service, medRepo, batchRepo } = setupService();
      const futureA = addDays(new Date(), 120);
      const futureB = addDays(new Date(), 240);
      medRepo.find.mockResolvedValueOnce([{ id: 'med-1' }]);
      batchRepo.findOne.mockResolvedValueOnce({
        id: 'batch-existing',
        medicineId: 'med-1',
        batchNo: 'LOT-001',
        expiryDate: futureA,
        quantityInitial: 20,
        quantityRemaining: 20,
      });

      await expect(
        service.importInventory(
          {
            items: [
              {
                medicineId: 'med-1',
                batchNo: 'LOT-001',
                expiryDate: futureB,
                quantity: 10,
                importPrice: 1000,
              },
            ],
          },
          'pharmacist-1',
        ),
      ).rejects.toMatchObject({
        code: ErrorCodes.BATCH_EXPIRY_CONFLICT,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('throws 400 BATCH_EXPIRED when expiryDate is today or in the past', async () => {
      const { service, medRepo } = setupService();
      const today = addDays(new Date(), 0);
      medRepo.find.mockResolvedValueOnce([{ id: 'med-1' }]);

      await expect(
        service.importInventory(
          {
            items: [
              {
                medicineId: 'med-1',
                batchNo: 'LOT-OLD',
                expiryDate: today,
                quantity: 10,
                importPrice: 1000,
              },
            ],
          },
          'pharmacist-1',
        ),
      ).rejects.toMatchObject({
        code: ErrorCodes.BATCH_EXPIRED,
        httpStatus: HttpStatus.BAD_REQUEST,
      });
    });
  });

  describe('dispensePrescription (TV5-05)', () => {
    it('throws 409 INVOICE_NOT_PAID when appointment invoice is not paid (BR-13)', async () => {
      const { service, manager, invoicesService } = setupService();
      (manager.query as jest.Mock).mockResolvedValueOnce([
        { id: 'pres-1', status: PrescriptionStatus.Issued, appointmentId: 'appt-1' },
      ]);
      invoicesService.isPaid.mockResolvedValueOnce(false);

      await expect(service.dispensePrescription('pres-1', 'pharm-1')).rejects.toMatchObject({
        code: ErrorCodes.INVOICE_NOT_PAID,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('throws 409 INVALID_TRANSITION when prescription is not in issued status', async () => {
      const { service, manager } = setupService();
      (manager.query as jest.Mock).mockResolvedValueOnce([
        { id: 'pres-1', status: PrescriptionStatus.Dispensed, appointmentId: 'appt-1' },
      ]);

      await expect(service.dispensePrescription('pres-1', 'pharm-1')).rejects.toMatchObject({
        code: ErrorCodes.INVALID_TRANSITION,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('dispenses across two batches in FEFO order and records negative transactions', async () => {
      const { service, manager, txRepo, invoicesService, prescriptionsService } = setupService();
      const d1 = addDays(new Date(), 30);
      const d2 = addDays(new Date(), 90);
      const dispensedAt = new Date();

      invoicesService.isPaid.mockResolvedValueOnce(true);
      prescriptionsService.markDispensed.mockResolvedValueOnce({
        id: 'pres-1',
        status: PrescriptionStatus.Dispensed,
        dispensedAt,
      } as never);
      (manager.query as jest.Mock)
        .mockResolvedValueOnce([
          { id: 'pres-1', status: PrescriptionStatus.Issued, appointmentId: 'appt-1' },
        ])
        .mockResolvedValueOnce([
          {
            medicineId: 'med-1',
            medicineCode: 'PARA500',
            medicineName: 'Paracetamol 500mg',
            unit: 'viên',
            quantity: 15,
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'b-1',
            batchNo: 'LOT-1',
            expiryDate: d1,
            quantityRemaining: 8,
            importedAt: '2026-10-01T00:00:00Z',
          },
          {
            id: 'b-2',
            batchNo: 'LOT-2',
            expiryDate: d2,
            quantityRemaining: 50,
            importedAt: '2026-10-02T00:00:00Z',
          },
        ])
        .mockResolvedValueOnce([]) // update b-1
        .mockResolvedValueOnce([]); // update b-2

      const res = await service.dispensePrescription('pres-1', 'pharm-1');

      expect(prescriptionsService.markDispensed).toHaveBeenCalledWith('pres-1', 'pharm-1', manager);
      expect(res.status).toBe(PrescriptionStatus.Dispensed);
      expect(res.dispensedAt).toBe(dispensedAt);
      expect(res.items[0].batches).toEqual([
        { batchId: 'b-1', batchNo: 'LOT-1', expiryDate: d1, qty: 8 },
        { batchId: 'b-2', batchNo: 'LOT-2', expiryDate: d2, qty: 7 },
      ]);
      expect(txRepo.save).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          batchId: 'b-1',
          type: InventoryTransactionType.Dispense,
          quantity: -8,
          referenceType: InventoryReferenceType.Prescription,
          referenceId: 'pres-1',
        }),
      );
      expect(txRepo.save).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          batchId: 'b-2',
          type: InventoryTransactionType.Dispense,
          quantity: -7,
        }),
      );
    });
  });

  describe('getInventoryAlerts & getTopMedicinesReport (TV5-08 & TV5-10)', () => {
    it('groups expired, nearExpiry (< 90d), and lowStock correctly', async () => {
      const { service, dataSource } = setupService();
      const today = '2026-12-08';

      (dataSource.query as jest.Mock)
        .mockResolvedValueOnce([
          {
            batchId: 'b-exp',
            medicineId: 'm1',
            medicineCode: 'M1',
            medicineName: 'Thuốc A',
            unit: 'viên',
            batchNo: 'L-EXP',
            expiryDate: '2026-12-07',
            quantityRemaining: 10,
          },
          {
            batchId: 'b-today',
            medicineId: 'm1',
            medicineCode: 'M1',
            medicineName: 'Thuốc A',
            unit: 'viên',
            batchNo: 'L-TODAY',
            expiryDate: '2026-12-08',
            quantityRemaining: 5,
          },
          {
            batchId: 'b-89',
            medicineId: 'm2',
            medicineCode: 'M2',
            medicineName: 'Thuốc B',
            unit: 'viên',
            batchNo: 'L-89',
            expiryDate: '2027-03-07',
            quantityRemaining: 20,
          },
          {
            batchId: 'b-90',
            medicineId: 'm2',
            medicineCode: 'M2',
            medicineName: 'Thuốc B',
            unit: 'viên',
            batchNo: 'L-90',
            expiryDate: '2027-03-08',
            quantityRemaining: 30,
          },
        ])
        .mockResolvedValueOnce([
          {
            medicineId: 'm3',
            medicineCode: 'M3',
            medicineName: 'Thuốc C',
            unit: 'viên',
            minStock: 100,
            availableStock: 15,
          },
        ]);

      const alerts = await service.getInventoryAlerts(today);

      expect(alerts.expired).toHaveLength(1);
      expect(alerts.expired[0].batchId).toBe('b-exp');
      expect(alerts.nearExpiry.map((b) => b.batchId)).toEqual(['b-today', 'b-89']);
      expect(alerts.lowStock).toEqual([expect.objectContaining({ medicineId: 'm3', deficit: 85 })]);
      expect(alerts.summary.totalAlerts).toBe(4);
    });

    it('throws 400 INVALID_DATE_RANGE when from > to in top medicines report', async () => {
      const { service } = setupService();

      await expect(
        service.getTopMedicinesReport({ from: '2026-12-10', to: '2026-12-01', limit: 10 }),
      ).rejects.toMatchObject({
        code: ErrorCodes.INVALID_DATE_RANGE,
        httpStatus: HttpStatus.BAD_REQUEST,
      });
    });
  });
});
