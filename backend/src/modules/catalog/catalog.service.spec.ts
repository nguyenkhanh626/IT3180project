import { ServiceType } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { CatalogService } from './catalog.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { Icd10 } from './entities/icd10.entity';
import { Service } from './entities/service.entity';
import { Specialty } from './entities/specialty.entity';

const SPECIALTY_ID = '11111111-1111-1111-1111-111111111111';
const SERVICE_ID = '22222222-2222-2222-2222-222222222222';

function makeSpecialty(overrides: Partial<Specialty> = {}): Specialty {
  const base: Specialty = {
    id: SPECIALTY_ID,
    name: 'Noi tong quat',
    description: null,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };
  return Object.assign(base, overrides);
}

function makeService(overrides: Partial<Service> = {}): Service {
  const base: Service = {
    id: SERVICE_ID,
    code: 'NOI-KHAM',
    name: 'Kham noi tong quat',
    type: ServiceType.Consultation,
    specialtyId: SPECIALTY_ID,
    price: 150000,
    insuranceCovered: true,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };
  return Object.assign(base, overrides);
}

function makeCreateServiceDto(overrides: Partial<CreateServiceDto> = {}): CreateServiceDto {
  const base = {
    code: 'NOI-KHAM',
    name: 'Kham noi tong quat',
    type: ServiceType.Consultation,
    specialtyId: SPECIALTY_ID,
    price: 150000,
  } as CreateServiceDto;
  return Object.assign(base, overrides);
}

describe('CatalogService', () => {
  const specialtyRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };
  const serviceRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };
  const icd10Repo = { createQueryBuilder: jest.fn() };

  let catalog: CatalogService;

  beforeEach(() => {
    jest.resetAllMocks();
    specialtyRepo.create.mockImplementation((value: Partial<Specialty>) => value);
    specialtyRepo.save.mockImplementation((value: unknown) => Promise.resolve(value));
    serviceRepo.create.mockImplementation((value: Partial<Service>) => value);
    serviceRepo.save.mockImplementation((value: unknown) => Promise.resolve(value));
    catalog = new CatalogService(specialtyRepo as never, serviceRepo as never, icd10Repo as never);
  });

  describe('specialties', () => {
    it('loc chuyen khoa dang hoat dong', async () => {
      specialtyRepo.find.mockResolvedValueOnce([makeSpecialty()]);

      const result = await catalog.listSpecialties(true);

      expect(specialtyRepo.find).toHaveBeenCalledWith({
        where: { isActive: true },
        order: { name: 'ASC' },
      });
      expect(result[0]).toMatchObject({ id: SPECIALTY_ID, name: 'Noi tong quat' });
    });

    it('tra tat ca chuyen khoa khi khong truyen isActive', async () => {
      specialtyRepo.find.mockResolvedValueOnce([]);

      await catalog.listSpecialties();

      expect(specialtyRepo.find).toHaveBeenCalledWith({ where: {}, order: { name: 'ASC' } });
    });

    it('bao loi SPECIALTY_NAME_TAKEN khi trung ten', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(makeSpecialty());

      await expect(catalog.createSpecialty({ name: 'Noi tong quat' })).rejects.toMatchObject({
        code: ErrorCodes.SPECIALTY_NAME_TAKEN,
      });
      expect(specialtyRepo.save).not.toHaveBeenCalled();
    });

    it('tao chuyen khoa moi, trim ten va mac dinh isActive = true', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(null);

      const result = await catalog.createSpecialty({ name: '  Nhi  ', description: 'Kham nhi' });

      const savedArg = specialtyRepo.save.mock.calls[0][0] as Specialty;
      expect(savedArg.name).toBe('Nhi');
      expect(savedArg.isActive).toBe(true);
      expect(result.name).toBe('Nhi');
    });

    it('nem SPECIALTY_NOT_FOUND khi cap nhat chuyen khoa khong ton tai', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(null);

      await expect(catalog.updateSpecialty(SPECIALTY_ID, { name: 'X' })).rejects.toMatchObject({
        code: ErrorCodes.SPECIALTY_NOT_FOUND,
      });
    });

    it('vo hieu hoa chuyen khoa bang isActive = false (khong xoa cung)', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(makeSpecialty());

      const result = await catalog.updateSpecialty(SPECIALTY_ID, { isActive: false });

      expect(result.isActive).toBe(false);
      expect(specialtyRepo.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('services', () => {
    it('loc dich vu theo chuyen khoa, loai va tra kem ten chuyen khoa', async () => {
      serviceRepo.find.mockResolvedValueOnce([makeService({ specialty: makeSpecialty() })]);

      const result = await catalog.listServices({
        specialtyId: SPECIALTY_ID,
        type: ServiceType.Consultation,
      });

      expect(serviceRepo.find).toHaveBeenCalledWith({
        where: { specialtyId: SPECIALTY_ID, type: ServiceType.Consultation },
        relations: ['specialty'],
        order: { code: 'ASC' },
      });
      expect(result[0].specialtyName).toBe('Noi tong quat');
    });

    it('nem SPECIALTY_NOT_FOUND khi tao dich vu voi chuyen khoa khong ton tai', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(null);

      await expect(catalog.createService(makeCreateServiceDto())).rejects.toMatchObject({
        code: ErrorCodes.SPECIALTY_NOT_FOUND,
      });
      expect(serviceRepo.save).not.toHaveBeenCalled();
    });

    it('bao loi SERVICE_CODE_TAKEN khi trung ma dich vu', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(makeSpecialty());
      serviceRepo.findOne.mockResolvedValueOnce(makeService());

      await expect(
        catalog.createService(makeCreateServiceDto({ type: ServiceType.Lab })),
      ).rejects.toMatchObject({ code: ErrorCodes.SERVICE_CODE_TAKEN });
    });

    it('bao loi CONSULTATION_SERVICE_EXISTS khi khoa da co dich vu kham', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(makeSpecialty());
      serviceRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(makeService());

      await expect(catalog.createService(makeCreateServiceDto())).rejects.toMatchObject({
        code: ErrorCodes.CONSULTATION_SERVICE_EXISTS,
      });
    });

    it('tao dich vu moi va tra gia dang number', async () => {
      specialtyRepo.findOne.mockResolvedValueOnce(makeSpecialty());
      serviceRepo.findOne.mockResolvedValue(null);

      const result = await catalog.createService(
        makeCreateServiceDto({ type: ServiceType.Lab, price: 200000 }),
      );

      expect(result.price).toBe(200000);
      expect(result.insuranceCovered).toBe(false);
      expect(result.specialtyName).toBe('Noi tong quat');
    });

    it('nem SERVICE_NOT_FOUND khi cap nhat dich vu khong ton tai', async () => {
      serviceRepo.findOne.mockResolvedValueOnce(null);

      await expect(catalog.updateService(SERVICE_ID, { price: 1 })).rejects.toMatchObject({
        code: ErrorCodes.SERVICE_NOT_FOUND,
      });
    });

    it('cap nhat gia dich vu va giu kieu number', async () => {
      serviceRepo.findOne
        .mockResolvedValueOnce(makeService({ specialty: makeSpecialty() }))
        .mockResolvedValueOnce(null);

      const result = await catalog.updateService(SERVICE_ID, { price: 275000 });

      const savedArg = serviceRepo.save.mock.calls[0][0] as Service;
      expect(savedArg.price).toBe(275000);
      expect(result.price).toBe(275000);
    });

    it('map loi 23505 cua consultation sang CONSULTATION_SERVICE_EXISTS', async () => {
      serviceRepo.findOne
        .mockResolvedValueOnce(makeService({ specialty: makeSpecialty(), type: ServiceType.Lab }))
        .mockResolvedValueOnce(null);
      serviceRepo.save.mockRejectedValueOnce({
        code: '23505',
        constraint: 'ux_services_consultation_specialty',
      });

      await expect(
        catalog.updateService(SERVICE_ID, { type: ServiceType.Consultation }),
      ).rejects.toMatchObject({ code: ErrorCodes.CONSULTATION_SERVICE_EXISTS });
    });
  });

  describe('searchIcd10', () => {
    it('tim khong dau bang unaccent va gioi han 20 ket qua', async () => {
      const rows: Icd10[] = [{ code: 'J02.9', nameVi: 'Viem hong cap' }];
      const builder = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValueOnce(rows),
      };
      icd10Repo.createQueryBuilder.mockReturnValueOnce(builder);

      const result = await catalog.searchIcd10('viem hong');

      expect(icd10Repo.createQueryBuilder).toHaveBeenCalledWith('icd');
      expect(builder.where).toHaveBeenCalledWith(
        'icd.code ILIKE :like OR unaccent(icd.name_vi) ILIKE unaccent(:like)',
        { like: '%viem hong%' },
      );
      expect(builder.take).toHaveBeenCalledWith(20);
      expect(result).toEqual([{ code: 'J02.9', nameVi: 'Viem hong cap' }]);
    });

    it('tra mang rong khi tu khoa rong', async () => {
      const result = await catalog.searchIcd10('   ');

      expect(result).toEqual([]);
      expect(icd10Repo.createQueryBuilder).not.toHaveBeenCalled();
    });
  });
});
