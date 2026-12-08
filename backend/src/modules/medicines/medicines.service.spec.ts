import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ErrorCodes } from '../../common/errors/error-codes';
import { Medicine } from './entities/medicine.entity';
import { MedicinesService } from './medicines.service';

describe('MedicinesService (TV5-01 & TV5-02)', () => {
  function setupService() {
    const medicineRepo = {
      findOne: jest.fn(),
      create: jest.fn((data: Partial<Medicine>) => ({ ...data })),
      save: jest.fn(async (entity: Partial<Medicine>) => ({
        id: entity.id ?? 'med-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...entity,
      })),
    };

    const dataSource = {
      query: jest.fn(),
      manager: {
        query: jest.fn(),
      } as unknown as EntityManager,
    } as unknown as jest.Mocked<DataSource>;

    const service = new MedicinesService(
      dataSource,
      medicineRepo as unknown as Repository<Medicine>,
    );

    return { service, medicineRepo, dataSource };
  }

  describe('getAvailableStock (TV5-02)', () => {
    it('returns empty Map immediately without querying when medicineIds is empty', async () => {
      const { service, dataSource } = setupService();

      const map = await service.getAvailableStock([]);

      expect(map.size).toBe(0);
      expect(dataSource.manager.query).not.toHaveBeenCalled();
    });

    it('aggregates valid stock per medicineId and defaults missing ones to 0', async () => {
      const { service, dataSource } = setupService();
      (dataSource.manager.query as jest.Mock).mockResolvedValueOnce([
        { medicineId: 'med-1', totalStock: '58' },
      ]);

      const map = await service.getAvailableStock(['med-1', 'med-2', 'med-1']);

      expect(dataSource.manager.query).toHaveBeenCalledTimes(1);
      const [sql, params] = (dataSource.manager.query as jest.Mock).mock.calls[0] as [
        string,
        unknown[],
      ];
      expect(sql).toContain('expiry_date >=');
      expect(sql).toContain('quantity_remaining > 0');
      expect(params[0]).toEqual(['med-1', 'med-2']);
      expect(map.get('med-1')).toBe(58);
      expect(map.get('med-2')).toBe(0);
    });

    it('uses passed EntityManager when provided inside a transaction', async () => {
      const { service, dataSource } = setupService();
      const txManager = {
        query: jest.fn().mockResolvedValueOnce([{ medicineId: 'med-9', totalStock: 12 }]),
      } as unknown as EntityManager;

      const map = await service.getAvailableStock(['med-9'], txManager);

      expect(txManager.query).toHaveBeenCalledTimes(1);
      expect(dataSource.manager.query).not.toHaveBeenCalled();
      expect(map.get('med-9')).toBe(12);
    });
  });

  describe('findAll', () => {
    it('queries with unaccent search and attaches availableStock to each item', async () => {
      const { service, dataSource } = setupService();
      (dataSource.query as jest.Mock).mockResolvedValueOnce([{ total: 1 }]).mockResolvedValueOnce([
        {
          id: 'med-1',
          code: 'PARA500',
          name: 'Paracetamol 500mg',
          activeIngredient: 'Paracetamol',
          unit: 'viên',
          price: '1500',
          minStock: 50,
          insuranceCovered: true,
          manufacturer: 'DHG',
          category: 'Giảm đau - Hạ sốt',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);
      (dataSource.manager.query as jest.Mock).mockResolvedValueOnce([
        { medicineId: 'med-1', totalStock: '58' },
      ]);

      const result = await service.findAll({ q: 'para', page: 1, limit: 20, skip: 0 });

      expect(result.meta.total).toBe(1);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].price).toBe(1500);
      expect(result.data[0].availableStock).toBe(58);
      const countSql = (dataSource.query as jest.Mock).mock.calls[0][0] as string;
      expect(countSql).toContain('unaccent(m.name)');
      expect(countSql).toContain('m.is_active = true');
    });
  });

  describe('create & update (BR-17)', () => {
    it('throws 409 DUPLICATE_MEDICINE_CODE when code already exists', async () => {
      const { service, medicineRepo } = setupService();
      medicineRepo.save.mockRejectedValueOnce({ driverError: { code: '23505' } });

      await expect(
        service.create({
          code: 'PARA500',
          name: 'Paracetamol 500mg',
          unit: 'viên',
          price: 1500,
        }),
      ).rejects.toMatchObject({
        code: ErrorCodes.DUPLICATE_MEDICINE_CODE,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('updates isActive to false (soft-disable) and throws 404 when medicine is missing', async () => {
      const { service, medicineRepo, dataSource } = setupService();
      medicineRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.update('missing-id', { isActive: false })).rejects.toMatchObject({
        code: ErrorCodes.MEDICINE_NOT_FOUND,
        httpStatus: HttpStatus.NOT_FOUND,
      });

      const existing = {
        id: 'med-1',
        code: 'PARA500',
        name: 'Paracetamol 500mg',
        unit: 'viên',
        price: 1500,
        minStock: 50,
        insuranceCovered: true,
        isActive: true,
      } as Medicine;
      medicineRepo.findOne.mockResolvedValueOnce(existing);
      (dataSource.manager.query as jest.Mock).mockResolvedValueOnce([]);

      const updated = await service.update('med-1', { isActive: false, price: 2000 });
      expect(updated.isActive).toBe(false);
      expect(updated.price).toBe(2000);
      expect(updated.availableStock).toBe(0);
    });
  });
});
