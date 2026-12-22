import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AUDIT_KEY, AuditMetadata } from '../../common/decorators/audit.decorator';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { AuditAction, Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { UpsertPrescriptionDto } from '../prescriptions/dto/upsert-prescription.dto';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { CreateServiceOrdersDto } from './dto/create-service-orders.dto';
import { QueryTopDiseasesDto } from './dto/query-top-diseases.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { UpdateServiceOrderResultDto } from './dto/update-service-order-result.dto';
import { MedicalRecordsController } from './medical-records.controller';
import { MedicalRecordsService } from './medical-records.service';
import { ServiceOrdersController } from './service-orders.controller';
import { TopDiseasesReportController } from './top-diseases-report.controller';

describe('TV4 Controllers & DTOs (medical-records, service-orders, top-diseases)', () => {
  const reflector = new Reflector();

  const doctorUser: AuthUser = {
    id: '11111111-1111-4111-8111-111111111111',
    username: 'bs01',
    role: Role.Doctor,
  };

  let medicalRecordsService: jest.Mocked<
    Pick<
      MedicalRecordsService,
      | 'startExamination'
      | 'findOne'
      | 'update'
      | 'finalize'
      | 'createServiceOrders'
      | 'updateServiceOrderResult'
      | 'cancelServiceOrder'
      | 'getTopDiseasesReport'
    >
  >;
  let prescriptionsService: jest.Mocked<Pick<PrescriptionsService, 'upsertForMedicalRecord'>>;

  let medicalRecordsController: MedicalRecordsController;
  let serviceOrdersController: ServiceOrdersController;
  let topDiseasesController: TopDiseasesReportController;

  beforeEach(() => {
    medicalRecordsService = {
      startExamination: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      finalize: jest.fn(),
      createServiceOrders: jest.fn(),
      updateServiceOrderResult: jest.fn(),
      cancelServiceOrder: jest.fn(),
      getTopDiseasesReport: jest.fn(),
    };
    prescriptionsService = {
      upsertForMedicalRecord: jest.fn(),
    };

    medicalRecordsController = new MedicalRecordsController(
      medicalRecordsService as unknown as MedicalRecordsService,
      prescriptionsService as unknown as PrescriptionsService,
    );
    serviceOrdersController = new ServiceOrdersController(
      medicalRecordsService as unknown as MedicalRecordsService,
    );
    topDiseasesController = new TopDiseasesReportController(
      medicalRecordsService as unknown as MedicalRecordsService,
    );
  });

  describe('MedicalRecordsController delegation & metadata', () => {
    const recordId = '22222222-2222-4222-8222-222222222222';

    it('ủy quyền đầy đủ các endpoint sang MedicalRecordsService và PrescriptionsService', async () => {
      const startDto: CreateMedicalRecordDto = {
        appointmentId: '33333333-3333-4333-8333-333333333333',
      };
      const updateDto: UpdateMedicalRecordDto = { symptoms: 'Ho khan', icd10Code: 'J00' };
      const prescriptionDto: UpsertPrescriptionDto = {
        note: 'Uống sau ăn',
        items: [{ medicineId: '44444444-4444-4444-8444-444444444444', quantity: 10 }],
      };
      const serviceOrdersDto: CreateServiceOrdersDto = {
        serviceIds: ['55555555-5555-4555-8555-555555555555'],
      };

      await medicalRecordsController.startExamination(startDto, doctorUser);
      expect(medicalRecordsService.startExamination).toHaveBeenCalledWith(startDto, doctorUser);

      await medicalRecordsController.findOne(recordId, doctorUser);
      expect(medicalRecordsService.findOne).toHaveBeenCalledWith(recordId, doctorUser);

      await medicalRecordsController.update(recordId, updateDto, doctorUser);
      expect(medicalRecordsService.update).toHaveBeenCalledWith(recordId, updateDto, doctorUser);

      await medicalRecordsController.upsertPrescription(recordId, prescriptionDto, doctorUser);
      expect(prescriptionsService.upsertForMedicalRecord).toHaveBeenCalledWith(
        recordId,
        prescriptionDto,
        doctorUser,
      );

      await medicalRecordsController.finalize(recordId, doctorUser);
      expect(medicalRecordsService.finalize).toHaveBeenCalledWith(recordId, doctorUser);

      await medicalRecordsController.createServiceOrders(recordId, serviceOrdersDto, doctorUser);
      expect(medicalRecordsService.createServiceOrders).toHaveBeenCalledWith(
        recordId,
        serviceOrdersDto,
        doctorUser,
      );
    });

    it('gắn đúng metadata @Roles và @Audit trên từng endpoint của MedicalRecordsController', () => {
      const proto = MedicalRecordsController.prototype;

      expect(reflector.get<Role[]>(ROLES_KEY, proto.startExamination)).toEqual([Role.Doctor]);
      expect(reflector.get<Role[]>(ROLES_KEY, proto.findOne)).toEqual([
        Role.Doctor,
        Role.Patient,
        Role.Admin,
      ]);
      expect(reflector.get<Role[]>(ROLES_KEY, proto.update)).toEqual([Role.Doctor]);
      expect(reflector.get<Role[]>(ROLES_KEY, proto.upsertPrescription)).toEqual([Role.Doctor]);
      expect(reflector.get<Role[]>(ROLES_KEY, proto.finalize)).toEqual([Role.Doctor]);
      expect(reflector.get<Role[]>(ROLES_KEY, proto.createServiceOrders)).toEqual([Role.Doctor]);

      expect(reflector.get<AuditMetadata>(AUDIT_KEY, proto.startExamination)).toMatchObject({
        action: AuditAction.CreateRecord,
        entity: 'medical_records',
      });
      expect(reflector.get<AuditMetadata>(AUDIT_KEY, proto.update)).toMatchObject({
        action: AuditAction.UpdateRecord,
        entity: 'medical_records',
      });
      expect(reflector.get<AuditMetadata>(AUDIT_KEY, proto.finalize)).toMatchObject({
        action: AuditAction.FinalizeRecord,
        entity: 'medical_records',
      });
    });
  });

  describe('ServiceOrdersController delegation & RBAC', () => {
    const orderId = '66666666-6666-4666-8666-666666666666';

    it('ủy quyền updateResult và cancel đúng tham số', async () => {
      const dto: UpdateServiceOrderResultDto = { resultText: 'Bình thường' };

      await serviceOrdersController.updateResult(orderId, dto, doctorUser);
      expect(medicalRecordsService.updateServiceOrderResult).toHaveBeenCalledWith(
        orderId,
        dto,
        doctorUser,
      );

      await serviceOrdersController.cancel(orderId, doctorUser);
      expect(medicalRecordsService.cancelServiceOrder).toHaveBeenCalledWith(orderId, doctorUser);
    });

    it('giới hạn cả hai endpoint cận lâm sàng chỉ cho Role.Doctor', () => {
      const proto = ServiceOrdersController.prototype;
      expect(reflector.get<Role[]>(ROLES_KEY, proto.updateResult)).toEqual([Role.Doctor]);
      expect(reflector.get<Role[]>(ROLES_KEY, proto.cancel)).toEqual([Role.Doctor]);
    });
  });

  describe('TopDiseasesReportController & QueryTopDiseasesDto', () => {
    it('ủy quyền getTopDiseases sang MedicalRecordsService và chỉ cho phép Role.Admin', async () => {
      const query = plainToInstance(QueryTopDiseasesDto, {
        from: '2026-11-01',
        to: '2026-11-30',
        limit: '5',
      });

      await topDiseasesController.getTopDiseases(query);
      expect(medicalRecordsService.getTopDiseasesReport).toHaveBeenCalledWith(query);
      expect(
        reflector.get<Role[]>(ROLES_KEY, TopDiseasesReportController.prototype.getTopDiseases),
      ).toEqual([Role.Admin]);
    });

    it('validate đúng giá trị mặc định và các biên của QueryTopDiseasesDto', async () => {
      const defaultDto = plainToInstance(QueryTopDiseasesDto, {});
      expect(defaultDto.limit).toBe(10);
      expect(await validate(defaultDto)).toHaveLength(0);

      const validDto = plainToInstance(QueryTopDiseasesDto, {
        from: '2026-10-01',
        to: '2026-12-31',
        limit: '50',
      });
      expect(validDto.limit).toBe(50);
      expect(await validate(validDto)).toHaveLength(0);

      const tooSmall = plainToInstance(QueryTopDiseasesDto, { limit: '0' });
      expect((await validate(tooSmall)).some((e) => e.property === 'limit')).toBe(true);

      const tooLarge = plainToInstance(QueryTopDiseasesDto, { limit: '51' });
      expect((await validate(tooLarge)).some((e) => e.property === 'limit')).toBe(true);

      const nonInt = plainToInstance(QueryTopDiseasesDto, { limit: '10.5' });
      expect((await validate(nonInt)).some((e) => e.property === 'limit')).toBe(true);
    });
  });
});
