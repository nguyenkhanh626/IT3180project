import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Not, Repository } from 'typeorm';
import { ServiceType } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { Icd10Dto, ServiceDto, SpecialtyDto } from './dto/catalog-response.dto';
import { CreateServiceDto } from './dto/create-service.dto';
import { CreateSpecialtyDto } from './dto/create-specialty.dto';
import { QueryServicesDto } from './dto/query-services.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { UpdateSpecialtyDto } from './dto/update-specialty.dto';
import { Icd10 } from './entities/icd10.entity';
import { Service } from './entities/service.entity';
import { Specialty } from './entities/specialty.entity';

/** So ket qua toi da tra ve khi tim ma ICD-10. */
const ICD10_SEARCH_LIMIT = 20;

/**
 * Danh muc chuyen khoa, dich vu va ma benh ICD-10 (TV1-07).
 * Khong xoa cung (BR-17): chi tao, cap nhat va bat/tat is_active.
 */
@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Specialty)
    private readonly specialtyRepository: Repository<Specialty>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(Icd10)
    private readonly icd10Repository: Repository<Icd10>,
  ) {}

  /** Danh sach chuyen khoa, sap xep theo ten; isActive bo trong => tra tat ca. */
  async listSpecialties(isActive?: boolean): Promise<SpecialtyDto[]> {
    const specialties = await this.specialtyRepository.find({
      where: isActive === undefined ? {} : { isActive },
      order: { name: 'ASC' },
    });
    return specialties.map((item) => this.toSpecialtyDto(item));
  }

  async createSpecialty(dto: CreateSpecialtyDto): Promise<SpecialtyDto> {
    const name = dto.name.trim();
    const existing = await this.specialtyRepository.findOne({ where: { name } });
    if (existing) {
      throw this.specialtyNameTaken();
    }

    const entity = this.specialtyRepository.create({
      name,
      description: dto.description?.trim() || null,
      isActive: dto.isActive ?? true,
    });

    try {
      const saved = await this.specialtyRepository.save(entity);
      return this.toSpecialtyDto(saved);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw this.specialtyNameTaken();
      }
      throw err;
    }
  }

  async updateSpecialty(id: string, dto: UpdateSpecialtyDto): Promise<SpecialtyDto> {
    const specialty = await this.specialtyRepository.findOne({ where: { id } });
    if (!specialty) {
      throw AppError.notFound(ErrorCodes.SPECIALTY_NOT_FOUND, 'Khong tim thay chuyen khoa.');
    }

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (name !== specialty.name) {
        const existing = await this.specialtyRepository.findOne({ where: { name, id: Not(id) } });
        if (existing) {
          throw this.specialtyNameTaken();
        }
      }
      specialty.name = name;
    }

    if (dto.description !== undefined) {
      specialty.description = dto.description?.trim() || null;
    }
    if (dto.isActive !== undefined) {
      specialty.isActive = dto.isActive;
    }

    try {
      const saved = await this.specialtyRepository.save(specialty);
      return this.toSpecialtyDto(saved);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        throw this.specialtyNameTaken();
      }
      throw err;
    }
  }

  /** Danh sach dich vu kem ten chuyen khoa; loc theo chuyen khoa / loai / trang thai. */
  async listServices(query: QueryServicesDto): Promise<ServiceDto[]> {
    const where: FindOptionsWhere<Service> = {};
    if (query.specialtyId) {
      where.specialtyId = query.specialtyId;
    }
    if (query.type) {
      where.type = query.type;
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    const services = await this.serviceRepository.find({
      where,
      relations: ['specialty'],
      order: { code: 'ASC' },
    });
    return services.map((item) => this.toServiceDto(item));
  }

  async createService(dto: CreateServiceDto): Promise<ServiceDto> {
    const specialty = await this.specialtyRepository.findOne({ where: { id: dto.specialtyId } });
    if (!specialty) {
      throw AppError.notFound(ErrorCodes.SPECIALTY_NOT_FOUND, 'Khong tim thay chuyen khoa.');
    }

    const code = dto.code.trim();
    const existingCode = await this.serviceRepository.findOne({ where: { code } });
    if (existingCode) {
      throw AppError.conflict(ErrorCodes.SERVICE_CODE_TAKEN, 'Ma dich vu da ton tai.');
    }

    if (dto.type === ServiceType.Consultation) {
      await this.assertNoOtherConsultation(dto.specialtyId, null);
    }

    const entity = this.serviceRepository.create({
      code,
      name: dto.name.trim(),
      type: dto.type,
      specialtyId: dto.specialtyId,
      price: dto.price,
      insuranceCovered: dto.insuranceCovered ?? false,
      isActive: dto.isActive ?? true,
    });

    try {
      const saved = await this.serviceRepository.save(entity);
      saved.specialty = specialty;
      return this.toServiceDto(saved);
    } catch (err) {
      throw this.toServiceUniqueError(err);
    }
  }

  async updateService(id: string, dto: UpdateServiceDto): Promise<ServiceDto> {
    const service = await this.serviceRepository.findOne({
      where: { id },
      relations: ['specialty'],
    });
    if (!service) {
      throw AppError.notFound(ErrorCodes.SERVICE_NOT_FOUND, 'Khong tim thay dich vu.');
    }

    const nextSpecialtyId = dto.specialtyId ?? service.specialtyId;
    let nextSpecialty: Specialty | null = service.specialty ?? null;
    if (!nextSpecialty || nextSpecialty.id !== nextSpecialtyId) {
      nextSpecialty = await this.specialtyRepository.findOne({ where: { id: nextSpecialtyId } });
      if (!nextSpecialty) {
        throw AppError.notFound(ErrorCodes.SPECIALTY_NOT_FOUND, 'Khong tim thay chuyen khoa.');
      }
    }

    if (dto.code !== undefined) {
      const code = dto.code.trim();
      if (code !== service.code) {
        const existing = await this.serviceRepository.findOne({ where: { code, id: Not(id) } });
        if (existing) {
          throw AppError.conflict(ErrorCodes.SERVICE_CODE_TAKEN, 'Ma dich vu da ton tai.');
        }
      }
      service.code = code;
    }

    const nextType = dto.type ?? service.type;
    if (nextType === ServiceType.Consultation) {
      await this.assertNoOtherConsultation(nextSpecialtyId, id);
    }

    if (dto.name !== undefined) {
      service.name = dto.name.trim();
    }
    if (dto.type !== undefined) {
      service.type = dto.type;
    }
    if (dto.specialtyId !== undefined) {
      service.specialtyId = dto.specialtyId;
    }
    if (dto.price !== undefined) {
      service.price = dto.price;
    }
    if (dto.insuranceCovered !== undefined) {
      service.insuranceCovered = dto.insuranceCovered;
    }
    if (dto.isActive !== undefined) {
      service.isActive = dto.isActive;
    }

    try {
      const saved = await this.serviceRepository.save(service);
      saved.specialty = nextSpecialty ?? undefined;
      return this.toServiceDto(saved);
    } catch (err) {
      throw this.toServiceUniqueError(err);
    }
  }

  /** Tim ICD-10 theo ma hoac ten bo dau (unaccent), toi da 20 ket qua. */
  async searchIcd10(keyword: string): Promise<Icd10Dto[]> {
    const q = keyword.trim();
    if (!q) {
      return [];
    }

    const rows = await this.icd10Repository
      .createQueryBuilder('icd')
      .where('icd.code ILIKE :like OR unaccent(icd.name_vi) ILIKE unaccent(:like)', {
        like: `%${q}%`,
      })
      .orderBy('icd.code', 'ASC')
      .take(ICD10_SEARCH_LIMIT)
      .getMany();

    return rows.map((row) => ({ code: row.code, nameVi: row.nameVi }));
  }

  /** Moi chuyen khoa chi duoc co 1 dich vu loai consultation (gia kham). */
  private async assertNoOtherConsultation(
    specialtyId: string,
    excludeId: string | null,
  ): Promise<void> {
    const where: FindOptionsWhere<Service> = { specialtyId, type: ServiceType.Consultation };
    if (excludeId) {
      where.id = Not(excludeId);
    }

    const existing = await this.serviceRepository.findOne({ where });
    if (existing) {
      throw AppError.conflict(
        ErrorCodes.CONSULTATION_SERVICE_EXISTS,
        'Chuyen khoa da co dich vu kham.',
      );
    }
  }

  private specialtyNameTaken(): AppError {
    return AppError.conflict(ErrorCodes.SPECIALTY_NAME_TAKEN, 'Ten chuyen khoa da ton tai.');
  }

  private isUniqueViolation(err: unknown): boolean {
    if (!err || typeof err !== 'object') {
      return false;
    }
    const candidate = err as { code?: unknown; driverError?: { code?: unknown } };
    return candidate.code === '23505' || candidate.driverError?.code === '23505';
  }

  private getUniqueConstraint(err: unknown): string | null {
    if (!err || typeof err !== 'object') {
      return null;
    }
    const candidate = err as { constraint?: unknown; driverError?: { constraint?: unknown } };
    const constraint = candidate.constraint ?? candidate.driverError?.constraint;
    return typeof constraint === 'string' ? constraint : null;
  }

  /** Map vi pham unique cua services (ma dich vu / consultation moi khoa). */
  private toServiceUniqueError(err: unknown): unknown {
    if (!this.isUniqueViolation(err)) {
      return err;
    }

    const constraint = this.getUniqueConstraint(err);
    if (constraint?.includes('consultation')) {
      return AppError.conflict(
        ErrorCodes.CONSULTATION_SERVICE_EXISTS,
        'Chuyen khoa da co dich vu kham.',
      );
    }
    if (constraint?.includes('code')) {
      return AppError.conflict(ErrorCodes.SERVICE_CODE_TAKEN, 'Ma dich vu da ton tai.');
    }
    return AppError.conflict(ErrorCodes.SERVICE_CODE_TAKEN, 'Du lieu dich vu da ton tai.');
  }

  private toSpecialtyDto(entity: Specialty): SpecialtyDto {
    return {
      id: entity.id,
      name: entity.name,
      description: entity.description,
      isActive: entity.isActive,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  private toServiceDto(entity: Service): ServiceDto {
    return {
      id: entity.id,
      code: entity.code,
      name: entity.name,
      type: entity.type,
      specialtyId: entity.specialtyId,
      specialtyName: entity.specialty?.name ?? null,
      price: entity.price,
      insuranceCovered: entity.insuranceCovered,
      isActive: entity.isActive,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
