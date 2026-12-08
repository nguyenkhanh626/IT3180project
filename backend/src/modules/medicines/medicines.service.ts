import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { QueryMedicinesDto } from './dto/query-medicines.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { Medicine } from './entities/medicine.entity';

export interface MedicineWithStock extends Medicine {
  availableStock: number;
}

export interface PaginatedMedicinesResult {
  data: MedicineWithStock[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class MedicinesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Medicine)
    private readonly medicineRepo: Repository<Medicine>,
  ) {}

  private isPostgresUniqueViolation(err: unknown): boolean {
    if (!err || typeof err !== 'object') {
      return false;
    }
    const candidate = err as { code?: unknown; driverError?: { code?: unknown } };
    return candidate.driverError?.code === '23505' || candidate.code === '23505';
  }

  /**
   * Hàm dùng chung cho TV4 (TV5-02): trả về Map<medicineId, availableStock>.
   * Chỉ cộng các lô còn hàng (quantity_remaining > 0) và chưa hết hạn (expiry_date >= hôm nay theo giờ VN).
   */
  async getAvailableStock(
    medicineIds: string[],
    manager?: EntityManager,
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    const uniqueIds = Array.from(new Set(medicineIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return result;
    }

    for (const id of uniqueIds) {
      result.set(id, 0);
    }

    const runner = manager ?? this.dataSource.manager;
    const rows: Array<{ medicineId: string; totalStock: string | number }> = await runner.query(
      `SELECT medicine_id AS "medicineId",
              COALESCE(SUM(quantity_remaining), 0) AS "totalStock"
       FROM medicine_batches
       WHERE medicine_id = ANY($1)
         AND quantity_remaining > 0
         AND expiry_date >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
       GROUP BY medicine_id`,
      [uniqueIds],
    );

    for (const row of rows ?? []) {
      result.set(row.medicineId, Number(row.totalStock ?? 0));
    }

    return result;
  }

  async findAll(query: QueryMedicinesDto): Promise<PaginatedMedicinesResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.isActive !== undefined) {
      params.push(query.isActive);
      conditions.push(`m.is_active = $${params.length}`);
    } else if (!query.includeInactive) {
      conditions.push(`m.is_active = true`);
    }

    if (query.category?.trim()) {
      params.push(query.category.trim());
      conditions.push(`LOWER(TRIM(COALESCE(m.category, ''))) = LOWER(TRIM($${params.length}))`);
    }

    if (query.q?.trim()) {
      params.push(`%${query.q.trim()}%`);
      const idx = params.length;
      conditions.push(
        `(unaccent(m.name) ILIKE unaccent($${idx}) OR unaccent(m.code) ILIKE unaccent($${idx}) OR unaccent(COALESCE(m.active_ingredient, '')) ILIKE unaccent($${idx}))`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows: Array<{ total: string | number }> = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total
       FROM medicines m
       ${whereClause}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const rows: Array<{
      id: string;
      code: string;
      name: string;
      activeIngredient: string | null;
      unit: string;
      price: string | number;
      minStock: number;
      insuranceCovered: boolean;
      manufacturer: string | null;
      category: string | null;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    }> = await this.dataSource.query(
      `SELECT m.id,
              m.code,
              m.name,
              m.active_ingredient AS "activeIngredient",
              m.unit,
              m.price,
              m.min_stock AS "minStock",
              m.insurance_covered AS "insuranceCovered",
              m.manufacturer,
              m.category,
              m.is_active AS "isActive",
              m.created_at AS "createdAt",
              m.updated_at AS "updatedAt"
       FROM medicines m
       ${whereClause}
       ORDER BY m.name ASC, m.code ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      listParams,
    );

    const stockMap = await this.getAvailableStock((rows ?? []).map((r) => r.id));

    const data: MedicineWithStock[] = (rows ?? []).map((row) => ({
      ...row,
      price: Number(row.price),
      availableStock: stockMap.get(row.id) ?? 0,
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

  async findCategories(): Promise<string[]> {
    const rows: Array<{ category: string }> = await this.dataSource.query(
      `SELECT DISTINCT TRIM(category) AS category
       FROM medicines
       WHERE category IS NOT NULL AND TRIM(category) <> ''
       ORDER BY category ASC`,
    );
    return (rows ?? []).map((r) => r.category);
  }

  async findOne(id: string): Promise<MedicineWithStock> {
    const medicine = await this.medicineRepo.findOne({ where: { id } });
    if (!medicine) {
      throw AppError.notFound(ErrorCodes.MEDICINE_NOT_FOUND, 'Không tìm thấy thuốc');
    }
    const stockMap = await this.getAvailableStock([id]);
    return {
      ...medicine,
      availableStock: stockMap.get(id) ?? 0,
    };
  }

  async create(dto: CreateMedicineDto): Promise<MedicineWithStock> {
    const entity = this.medicineRepo.create({
      code: dto.code.trim(),
      name: dto.name.trim(),
      activeIngredient: dto.activeIngredient?.trim() || null,
      unit: dto.unit.trim(),
      price: dto.price,
      minStock: dto.minStock ?? 0,
      insuranceCovered: dto.insuranceCovered ?? false,
      manufacturer: dto.manufacturer?.trim() || null,
      category: dto.category?.trim() || null,
      isActive: true,
    });

    try {
      const saved = await this.medicineRepo.save(entity);
      return {
        ...saved,
        availableStock: 0,
      };
    } catch (error) {
      if (this.isPostgresUniqueViolation(error)) {
        throw AppError.conflict(ErrorCodes.DUPLICATE_MEDICINE_CODE, 'Mã thuốc đã tồn tại');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateMedicineDto): Promise<MedicineWithStock> {
    const medicine = await this.medicineRepo.findOne({ where: { id } });
    if (!medicine) {
      throw AppError.notFound(ErrorCodes.MEDICINE_NOT_FOUND, 'Không tìm thấy thuốc');
    }

    if (dto.code !== undefined) medicine.code = dto.code.trim();
    if (dto.name !== undefined) medicine.name = dto.name.trim();
    if (dto.activeIngredient !== undefined) {
      medicine.activeIngredient = dto.activeIngredient?.trim() || null;
    }
    if (dto.unit !== undefined) medicine.unit = dto.unit.trim();
    if (dto.price !== undefined) medicine.price = dto.price;
    if (dto.minStock !== undefined) medicine.minStock = dto.minStock;
    if (dto.insuranceCovered !== undefined) medicine.insuranceCovered = dto.insuranceCovered;
    if (dto.manufacturer !== undefined) medicine.manufacturer = dto.manufacturer?.trim() || null;
    if (dto.category !== undefined) medicine.category = dto.category?.trim() || null;
    if (dto.isActive !== undefined) medicine.isActive = dto.isActive;

    try {
      const saved = await this.medicineRepo.save(medicine);
      const stockMap = await this.getAvailableStock([saved.id]);
      return {
        ...saved,
        availableStock: stockMap.get(saved.id) ?? 0,
      };
    } catch (error) {
      if (this.isPostgresUniqueViolation(error)) {
        throw AppError.conflict(ErrorCodes.DUPLICATE_MEDICINE_CODE, 'Mã thuốc đã tồn tại');
      }
      throw error;
    }
  }
}
