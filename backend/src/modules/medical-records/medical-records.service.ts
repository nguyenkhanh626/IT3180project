import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  MedicalRecordStatus,
  PrescriptionStatus,
  ServiceOrderStatus,
  ServiceType,
} from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { OwnershipService } from '../../common/services/ownership.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AppointmentsService } from '../appointments/appointments.service';
import { Icd10 } from '../catalog/entities/icd10.entity';
import { Service } from '../catalog/entities/service.entity';
import { Doctor } from '../doctors/entities/doctor.entity';
import { Invoice } from '../invoices/entities/invoice.entity';
import { InvoicesService } from '../invoices/invoices.service';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { CreateServiceOrdersDto } from './dto/create-service-orders.dto';
import { QueryTopDiseasesDto } from './dto/query-top-diseases.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { UpdateServiceOrderResultDto } from './dto/update-service-order-result.dto';
import { MedicalRecord } from './entities/medical-record.entity';
import { ServiceOrder } from './entities/service-order.entity';
import {
  calculateBmi,
  formatBloodPressure,
  parseBloodPressure,
  validateVitalSigns,
} from './medical-record-utils';

export interface MedicalRecordPrescriptionItemResponse {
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
}

export interface MedicalRecordPrescriptionResponse {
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
  items: MedicalRecordPrescriptionItemResponse[];
  details: MedicalRecordPrescriptionItemResponse[];
}

export interface ServiceOrderDetailResponse {
  id: string;
  medicalRecordId: string;
  serviceId: string;
  serviceCode: string | null;
  serviceName: string | null;
  serviceType: ServiceType | null;
  unitPrice: number;
  status: ServiceOrderStatus;
  resultText: string | null;
  performedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MedicalRecordDetailResponse {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  doctorName: string | null;
  specialtyName: string | null;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  temperatureC: number | null;
  temperature: number | null;
  heartRate: number | null;
  respiratoryRate: number | null;
  systolicBp: number | null;
  diastolicBp: number | null;
  bloodPressure: string | null;
  spo2: number | null;
  symptoms: string | null;
  medicalHistory: string | null;
  icd10Code: string | null;
  icd10Name: string | null;
  diagnosisNote: string | null;
  conclusion: string | null;
  status: MedicalRecordStatus;
  finalizedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    dob: string | null;
    gender: string;
    phone: string | null;
    bloodType: string | null;
    allergyNote: string | null;
    insuranceCode: string | null;
    insuranceRate: number;
    insuranceExpiry: string | null;
  } | null;
  prescription: MedicalRecordPrescriptionResponse | null;
  serviceOrders: ServiceOrderDetailResponse[];
}

export interface FinalizeMedicalRecordResponse {
  medicalRecord: MedicalRecordDetailResponse;
  invoice: Invoice;
}

export interface TopDiseaseReportItem {
  icd10Code: string;
  icd10Name: string;
  count: number;
  percentage: number;
}

export interface TopDiseasesReportResult {
  from: string;
  to: string;
  limit: number;
  totalCases: number;
  items: TopDiseaseReportItem[];
}

@Injectable()
export class MedicalRecordsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(MedicalRecord)
    private readonly medicalRecordRepo: Repository<MedicalRecord>,
    @InjectRepository(ServiceOrder)
    private readonly serviceOrderRepo: Repository<ServiceOrder>,
    @InjectRepository(Doctor)
    private readonly doctorRepo: Repository<Doctor>,
    @InjectRepository(Icd10)
    private readonly icd10Repo: Repository<Icd10>,
    private readonly appointmentsService: AppointmentsService,
    private readonly invoicesService: InvoicesService,
    private readonly prescriptionsService: PrescriptionsService,
    private readonly ownershipService: OwnershipService,
  ) {}

  /**
   * Bắt đầu khám bệnh từ lịch hẹn (TV4-01).
   */
  async startExamination(
    dto: CreateMedicalRecordDto,
    currentUser: AuthUser,
  ): Promise<MedicalRecord> {
    return this.dataSource.transaction(async (manager) => {
      const doctorRepo = manager.getRepository(Doctor);
      const recordRepo = manager.getRepository(MedicalRecord);

      const doctor = await doctorRepo.findOne({ where: { userId: currentUser.id } });
      if (!doctor) {
        throw AppError.forbidden(
          ErrorCodes.DOCTOR_NOT_FOUND,
          'Tài khoản chưa được liên kết với hồ sơ bác sĩ.',
        );
      }

      const existing = await recordRepo.findOne({
        where: { appointmentId: dto.appointmentId },
      });
      if (existing) {
        if (existing.doctorId !== doctor.id) {
          throw AppError.forbidden(
            ErrorCodes.FORBIDDEN,
            'Bạn không có quyền khám lịch hẹn của bác sĩ khác.',
          );
        }
        return existing;
      }

      let appointment;
      try {
        appointment = await this.appointmentsService.markInProgress(
          dto.appointmentId,
          doctor.id,
          manager,
        );
      } catch (error) {
        if (
          error instanceof AppError &&
          error.httpStatus === HttpStatus.BAD_REQUEST &&
          error.code === 'INVALID_APPOINTMENT_STATUS'
        ) {
          throw AppError.conflict(ErrorCodes.INVALID_TRANSITION, error.message);
        }
        throw error;
      }

      const record = recordRepo.create({
        appointmentId: appointment.id,
        patientId: appointment.patientId,
        doctorId: doctor.id,
        status: MedicalRecordStatus.InProgress,
      });

      return recordRepo.save(record);
    });
  }

  /**
   * Xem chi tiết bệnh án kèm tên ICD-10 và đơn thuốc (TV4-02, BR-16).
   */
  async findOne(id: string, currentUser: AuthUser): Promise<MedicalRecordDetailResponse> {
    const record = await this.medicalRecordRepo.findOne({
      where: { id },
      relations: ['icd10', 'patient', 'doctor', 'doctor.user', 'doctor.specialty'],
    });

    if (!record) {
      throw AppError.notFound(ErrorCodes.MEDICAL_RECORD_NOT_FOUND, 'Không tìm thấy bệnh án.');
    }

    this.ownershipService.assertPatientAccess(currentUser, record.patientId);

    const [prescription, serviceOrders] = await Promise.all([
      this.loadPrescriptionForRecord(record.id),
      this.loadServiceOrdersForRecord(record.id),
    ]);

    return this.toDetailResponse(record, prescription, serviceOrders);
  }

  /**
   * Cập nhật bệnh án (TV4-02): chỉ bác sĩ phụ trách, chưa chốt (BR-08), tự tính BMI (BR-09).
   */
  async update(
    id: string,
    dto: UpdateMedicalRecordDto,
    currentUser: AuthUser,
  ): Promise<MedicalRecordDetailResponse> {
    const doctor = await this.doctorRepo.findOne({ where: { userId: currentUser.id } });
    if (!doctor) {
      throw AppError.forbidden(
        ErrorCodes.DOCTOR_NOT_FOUND,
        'Tài khoản chưa được liên kết với hồ sơ bác sĩ.',
      );
    }

    const record = await this.medicalRecordRepo.findOne({ where: { id } });
    if (!record) {
      throw AppError.notFound(ErrorCodes.MEDICAL_RECORD_NOT_FOUND, 'Không tìm thấy bệnh án.');
    }

    if (record.doctorId !== doctor.id) {
      throw AppError.forbidden(
        ErrorCodes.FORBIDDEN,
        'Bạn không có quyền chỉnh sửa bệnh án của bác sĩ khác.',
      );
    }

    if (record.status === MedicalRecordStatus.Finalized) {
      throw AppError.conflict(
        ErrorCodes.RECORD_LOCKED,
        'Bệnh án đã được chốt và khóa, không thể chỉnh sửa.',
      );
    }

    validateVitalSigns({
      heightCm: dto.heightCm,
      weightKg: dto.weightKg,
      temperatureC: dto.temperatureC,
      heartRate: dto.heartRate,
      respiratoryRate: dto.respiratoryRate,
      systolicBp: dto.systolicBp,
      diastolicBp: dto.diastolicBp,
      bloodPressure: dto.bloodPressure,
      spo2: dto.spo2,
    });

    if (dto.icd10Code !== undefined) {
      const normalizedCode = dto.icd10Code?.trim() || null;
      if (normalizedCode) {
        const icd10 = await this.icd10Repo.findOne({ where: { code: normalizedCode } });
        if (!icd10) {
          throw AppError.badRequest(
            ErrorCodes.ICD10_NOT_FOUND,
            `Mã bệnh ICD-10 "${normalizedCode}" không tồn tại trong danh mục.`,
          );
        }
      }
      record.icd10Code = normalizedCode;
    }

    if (dto.heightCm !== undefined) record.heightCm = dto.heightCm;
    if (dto.weightKg !== undefined) record.weightKg = dto.weightKg;
    if (dto.temperatureC !== undefined) record.temperatureC = dto.temperatureC;
    if (dto.heartRate !== undefined) record.heartRate = dto.heartRate;
    if (dto.respiratoryRate !== undefined) record.respiratoryRate = dto.respiratoryRate;
    if (dto.spo2 !== undefined) record.spo2 = dto.spo2;

    if (dto.bloodPressure !== undefined) {
      if (dto.bloodPressure === null || dto.bloodPressure.trim() === '') {
        record.systolicBp = null;
        record.diastolicBp = null;
      } else {
        const parsed = parseBloodPressure(dto.bloodPressure);
        record.systolicBp = parsed.systolicBp;
        record.diastolicBp = parsed.diastolicBp;
      }
    } else {
      if (dto.systolicBp !== undefined) record.systolicBp = dto.systolicBp;
      if (dto.diastolicBp !== undefined) record.diastolicBp = dto.diastolicBp;
    }

    if (dto.symptoms !== undefined) record.symptoms = dto.symptoms?.trim() || null;
    if (dto.medicalHistory !== undefined)
      record.medicalHistory = dto.medicalHistory?.trim() || null;
    if (dto.diagnosisNote !== undefined) record.diagnosisNote = dto.diagnosisNote?.trim() || null;
    if (dto.conclusion !== undefined) record.conclusion = dto.conclusion?.trim() || null;

    record.bmi = calculateBmi(record.weightKg, record.heightCm);

    await this.medicalRecordRepo.save(record);

    return this.findOne(id, currentUser);
  }

  /**
   * Chốt bệnh án — transaction trung tâm (TV4-04):
   * (1) Kiểm tra in_progress, đã có icd10_code, mọi service_orders đã completed/cancelled
   * (2) Đặt status = finalized, finalized_at
   * (3) Đơn thuốc có dòng thì draft -> issued; đơn rỗng thì xóa
   * (4) AppointmentsService.markCompleted(appointmentId, manager)
   * (5) InvoicesService.createForVisit(appointmentId, manager)
   * Lỗi ở bất kỳ bước nào thì rollback toàn bộ transaction.
   */
  async finalize(id: string, currentUser: AuthUser): Promise<FinalizeMedicalRecordResponse> {
    const invoice = await this.dataSource.transaction(async (manager) => {
      const doctorRepo = manager.getRepository(Doctor);
      const recordRepo = manager.getRepository(MedicalRecord);
      const serviceOrderRepo = manager.getRepository(ServiceOrder);

      const doctor = await doctorRepo.findOne({ where: { userId: currentUser.id } });
      if (!doctor) {
        throw AppError.forbidden(
          ErrorCodes.DOCTOR_NOT_FOUND,
          'Tài khoản chưa được liên kết với hồ sơ bác sĩ.',
        );
      }

      const record = await recordRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!record) {
        throw AppError.notFound(ErrorCodes.MEDICAL_RECORD_NOT_FOUND, 'Không tìm thấy bệnh án.');
      }

      if (record.doctorId !== doctor.id) {
        throw AppError.forbidden(
          ErrorCodes.FORBIDDEN,
          'Bạn không có quyền chốt bệnh án của bác sĩ khác.',
        );
      }

      if (record.status !== MedicalRecordStatus.InProgress) {
        throw AppError.conflict(
          ErrorCodes.RECORD_LOCKED,
          'Bệnh án đã được chốt trước đó, không thể chốt lại.',
        );
      }

      if (!record.icd10Code || !record.icd10Code.trim()) {
        throw AppError.badRequest(
          ErrorCodes.ICD10_REQUIRED,
          'Vui lòng chọn mã chẩn đoán ICD-10 trước khi chốt bệnh án.',
        );
      }

      const pendingServiceOrders = await serviceOrderRepo.count({
        where: {
          medicalRecordId: record.id,
          status: ServiceOrderStatus.Ordered,
        },
      });
      if (pendingServiceOrders > 0) {
        throw AppError.conflict(
          ErrorCodes.PENDING_SERVICE_ORDERS,
          'Còn chỉ định cận lâm sàng chưa hoàn thành hoặc chưa hủy.',
        );
      }

      record.status = MedicalRecordStatus.Finalized;
      record.finalizedAt = new Date();
      await recordRepo.save(record);

      await this.prescriptionsService.finalizeForMedicalRecord(record.id, manager);

      try {
        await this.appointmentsService.markCompleted(record.appointmentId, manager);
      } catch (error) {
        if (
          error instanceof AppError &&
          error.httpStatus === HttpStatus.BAD_REQUEST &&
          error.code === 'INVALID_APPOINTMENT_STATUS'
        ) {
          throw AppError.conflict(ErrorCodes.INVALID_TRANSITION, error.message);
        }
        throw error;
      }

      return this.invoicesService.createForVisit(record.appointmentId, manager);
    });

    const medicalRecord = await this.findOne(id, currentUser);
    return {
      medicalRecord,
      invoice,
    };
  }

  /**
   * Báo cáo top bệnh theo mã ICD-10 của các bệnh án đã chốt (TV4-07).
   */
  async getTopDiseasesReport(query: QueryTopDiseasesDto): Promise<TopDiseasesReportResult> {
    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date());
    const defaultFrom = `${todayStr.slice(0, 7)}-01`;
    const from = query.from ? query.from.slice(0, 10) : defaultFrom;
    const to = query.to ? query.to.slice(0, 10) : todayStr;
    const limit = query.limit ?? 10;

    if (from > to) {
      throw AppError.badRequest(
        ErrorCodes.INVALID_DATE_RANGE,
        'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.',
      );
    }

    const totalRows: Array<{ totalCases: string | number }> = await this.dataSource.query(
      `SELECT COUNT(*)::int AS "totalCases"
       FROM medical_records mr
       WHERE mr.status = $1
         AND mr.icd10_code IS NOT NULL
         AND (COALESCE(mr.finalized_at, mr.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date`,
      [MedicalRecordStatus.Finalized, from, to],
    );
    const totalCases = Number(totalRows?.[0]?.totalCases ?? 0);

    if (totalCases === 0) {
      return {
        from,
        to,
        limit,
        totalCases: 0,
        items: [],
      };
    }

    const rows: Array<{
      icd10Code: string;
      icd10Name: string;
      count: string | number;
    }> = await this.dataSource.query(
      `SELECT mr.icd10_code AS "icd10Code",
              i.name_vi AS "icd10Name",
              COUNT(*)::int AS "count"
       FROM medical_records mr
       JOIN icd10 i ON i.code = mr.icd10_code
       WHERE mr.status = $1
         AND mr.icd10_code IS NOT NULL
         AND (COALESCE(mr.finalized_at, mr.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date
       GROUP BY mr.icd10_code, i.name_vi
       ORDER BY "count" DESC, mr.icd10_code ASC
       LIMIT $4`,
      [MedicalRecordStatus.Finalized, from, to, limit],
    );

    const items: TopDiseaseReportItem[] = (rows ?? []).map((row) => {
      const count = Number(row.count);
      const percentage = Math.round((count / totalCases) * 1000) / 10;
      return {
        icd10Code: row.icd10Code,
        icd10Name: row.icd10Name,
        count,
        percentage,
      };
    });

    return {
      from,
      to,
      limit,
      totalCases,
      items,
    };
  }

  /**
   * Chỉ định dịch vụ cận lâm sàng (TV4-08, BR-15):
   * - Chỉ cho phép dịch vụ loại lab / imaging đang hoạt động.
   * - Snapshot đơn giá hiện tại của dịch vụ.
   */
  async createServiceOrders(
    medicalRecordId: string,
    dto: CreateServiceOrdersDto,
    currentUser: AuthUser,
  ): Promise<ServiceOrderDetailResponse[]> {
    return this.dataSource.transaction(async (manager) => {
      const doctorRepo = manager.getRepository(Doctor);
      const recordRepo = manager.getRepository(MedicalRecord);
      const serviceRepo = manager.getRepository(Service);
      const orderRepo = manager.getRepository(ServiceOrder);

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
          'Bạn không có quyền chỉ định cận lâm sàng cho bệnh án của bác sĩ khác.',
        );
      }

      if (record.status === MedicalRecordStatus.Finalized) {
        throw AppError.conflict(
          ErrorCodes.RECORD_LOCKED,
          'Bệnh án đã chốt và khóa, không thể thêm chỉ định cận lâm sàng.',
        );
      }

      const uniqueServiceIds = Array.from(new Set(dto.serviceIds.filter(Boolean)));
      const services = await serviceRepo.find({ where: { id: In(uniqueServiceIds) } });
      const serviceMap = new Map(services.map((s) => [s.id, s]));

      for (const serviceId of uniqueServiceIds) {
        const svc = serviceMap.get(serviceId);
        if (!svc) {
          throw AppError.notFound(
            ErrorCodes.SERVICE_NOT_FOUND,
            `Không tìm thấy dịch vụ ${serviceId}.`,
          );
        }
        if (!svc.isActive) {
          throw AppError.badRequest(
            ErrorCodes.VALIDATION_ERROR,
            `Dịch vụ "${svc.name}" đã ngừng cung cấp.`,
          );
        }
        if (svc.type !== ServiceType.Lab && svc.type !== ServiceType.Imaging) {
          throw AppError.badRequest(
            ErrorCodes.INVALID_SERVICE_TYPE,
            `Chỉ được chỉ định dịch vụ cận lâm sàng (xét nghiệm hoặc chẩn đoán hình ảnh), không hỗ trợ "${svc.name}".`,
          );
        }
      }

      const entities = uniqueServiceIds.map((serviceId) => {
        const svc = serviceMap.get(serviceId)!;
        return orderRepo.create({
          medicalRecordId,
          serviceId,
          unitPrice: Number(svc.price),
          status: ServiceOrderStatus.Ordered,
          resultText: null,
          performedAt: null,
        });
      });

      const saved = await orderRepo.save(entities);

      return saved.map((order) => {
        const svc = serviceMap.get(order.serviceId);
        return this.toServiceOrderResponse({ ...order, service: svc });
      });
    });
  }

  /**
   * Nhập kết quả cận lâm sàng (TV4-08): ordered -> completed.
   */
  async updateServiceOrderResult(
    serviceOrderId: string,
    dto: UpdateServiceOrderResultDto,
    currentUser: AuthUser,
  ): Promise<ServiceOrderDetailResponse> {
    const doctor = await this.doctorRepo.findOne({ where: { userId: currentUser.id } });
    if (!doctor) {
      throw AppError.forbidden(
        ErrorCodes.DOCTOR_NOT_FOUND,
        'Tài khoản chưa được liên kết với hồ sơ bác sĩ.',
      );
    }

    const order = await this.serviceOrderRepo.findOne({
      where: { id: serviceOrderId },
      relations: ['medicalRecord', 'service'],
    });
    if (!order || !order.medicalRecord) {
      throw AppError.notFound(
        ErrorCodes.SERVICE_ORDER_NOT_FOUND,
        'Không tìm thấy chỉ định cận lâm sàng.',
      );
    }

    if (order.medicalRecord.doctorId !== doctor.id) {
      throw AppError.forbidden(
        ErrorCodes.FORBIDDEN,
        'Bạn không có quyền nhập kết quả cho bệnh án của bác sĩ khác.',
      );
    }

    if (order.medicalRecord.status === MedicalRecordStatus.Finalized) {
      throw AppError.conflict(
        ErrorCodes.RECORD_LOCKED,
        'Bệnh án đã chốt và khóa, không thể cập nhật kết quả cận lâm sàng.',
      );
    }

    if (order.status !== ServiceOrderStatus.Ordered) {
      throw AppError.conflict(
        ErrorCodes.INVALID_TRANSITION,
        `Chỉ được nhập kết quả khi chỉ định ở trạng thái ordered (hiện tại: ${order.status}).`,
      );
    }

    const trimmedResult = dto.resultText.trim();
    if (!trimmedResult) {
      throw AppError.badRequest(
        ErrorCodes.VALIDATION_ERROR,
        'Nội dung kết quả cận lâm sàng không được để trống.',
      );
    }

    order.resultText = trimmedResult;
    order.status = ServiceOrderStatus.Completed;
    order.performedAt = new Date();

    const saved = await this.serviceOrderRepo.save(order);
    return this.toServiceOrderResponse({ ...saved, service: order.service });
  }

  /**
   * Hủy chỉ định cận lâm sàng (TV4-08): ordered -> cancelled.
   */
  async cancelServiceOrder(
    serviceOrderId: string,
    currentUser: AuthUser,
  ): Promise<ServiceOrderDetailResponse> {
    const doctor = await this.doctorRepo.findOne({ where: { userId: currentUser.id } });
    if (!doctor) {
      throw AppError.forbidden(
        ErrorCodes.DOCTOR_NOT_FOUND,
        'Tài khoản chưa được liên kết với hồ sơ bác sĩ.',
      );
    }

    const order = await this.serviceOrderRepo.findOne({
      where: { id: serviceOrderId },
      relations: ['medicalRecord', 'service'],
    });
    if (!order || !order.medicalRecord) {
      throw AppError.notFound(
        ErrorCodes.SERVICE_ORDER_NOT_FOUND,
        'Không tìm thấy chỉ định cận lâm sàng.',
      );
    }

    if (order.medicalRecord.doctorId !== doctor.id) {
      throw AppError.forbidden(
        ErrorCodes.FORBIDDEN,
        'Bạn không có quyền hủy chỉ định cho bệnh án của bác sĩ khác.',
      );
    }

    if (order.medicalRecord.status === MedicalRecordStatus.Finalized) {
      throw AppError.conflict(
        ErrorCodes.RECORD_LOCKED,
        'Bệnh án đã chốt và khóa, không thể hủy chỉ định cận lâm sàng.',
      );
    }

    if (order.status !== ServiceOrderStatus.Ordered) {
      throw AppError.conflict(
        ErrorCodes.INVALID_TRANSITION,
        `Chỉ được hủy chỉ định khi đang ở trạng thái ordered (hiện tại: ${order.status}).`,
      );
    }

    order.status = ServiceOrderStatus.Cancelled;

    const saved = await this.serviceOrderRepo.save(order);
    return this.toServiceOrderResponse({ ...saved, service: order.service });
  }

  private async loadServiceOrdersForRecord(
    medicalRecordId: string,
  ): Promise<ServiceOrderDetailResponse[]> {
    const orders = await this.serviceOrderRepo.find({
      where: { medicalRecordId },
      relations: ['service'],
      order: { createdAt: 'ASC' },
    });
    return (orders ?? []).map((order) => this.toServiceOrderResponse(order));
  }

  private toServiceOrderResponse(order: ServiceOrder): ServiceOrderDetailResponse {
    return {
      id: order.id,
      medicalRecordId: order.medicalRecordId,
      serviceId: order.serviceId,
      serviceCode: order.service?.code ?? null,
      serviceName: order.service?.name ?? null,
      serviceType: order.service?.type ?? null,
      unitPrice: Number(order.unitPrice),
      status: order.status,
      resultText: order.resultText,
      performedAt: order.performedAt,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  private async loadPrescriptionForRecord(
    medicalRecordId: string,
  ): Promise<MedicalRecordPrescriptionResponse | null> {
    const presRows: Array<{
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
    }> = await this.dataSource.query(
      `SELECT id,
              medical_record_id AS "medicalRecordId",
              doctor_id AS "doctorId",
              status,
              note,
              issued_at AS "issuedAt",
              dispensed_by AS "dispensedBy",
              dispensed_at AS "dispensedAt",
              cancel_reason AS "cancelReason",
              created_at AS "createdAt",
              updated_at AS "updatedAt"
       FROM prescriptions
       WHERE medical_record_id = $1
       LIMIT 1`,
      [medicalRecordId],
    );

    if (!presRows || presRows.length === 0) {
      return null;
    }

    const pres = presRows[0];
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
      [pres.id],
    );

    const items: MedicalRecordPrescriptionItemResponse[] = (itemRows ?? []).map((row) => ({
      id: row.id,
      medicineId: row.medicineId,
      medicineCode: row.medicineCode,
      medicineName: row.medicineName,
      unit: row.unit,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unitPrice),
      dosage: row.dosage,
      usageNote: row.usageNote,
      instruction: row.usageNote,
    }));

    return {
      ...pres,
      items,
      details: items,
    };
  }

  private toDetailResponse(
    record: MedicalRecord,
    prescription: MedicalRecordPrescriptionResponse | null,
    serviceOrders: ServiceOrderDetailResponse[],
  ): MedicalRecordDetailResponse {
    const patient = record.patient
      ? {
          id: record.patient.id,
          patientCode: record.patient.patientCode,
          fullName: record.patient.fullName,
          dob: record.patient.dob ? String(record.patient.dob).slice(0, 10) : null,
          gender: record.patient.gender,
          phone: record.patient.phone,
          bloodType: record.patient.bloodType,
          allergyNote: record.patient.allergyNote,
          insuranceCode: record.patient.insuranceCode,
          insuranceRate: Number(record.patient.insuranceRate ?? 0),
          insuranceExpiry: record.patient.insuranceExpiry
            ? String(record.patient.insuranceExpiry).slice(0, 10)
            : null,
        }
      : null;

    return {
      id: record.id,
      appointmentId: record.appointmentId,
      patientId: record.patientId,
      doctorId: record.doctorId,
      doctorName: record.doctor?.user?.fullName ?? null,
      specialtyName: record.doctor?.specialty?.name ?? null,
      heightCm: record.heightCm,
      weightKg: record.weightKg,
      bmi: record.bmi,
      temperatureC: record.temperatureC,
      temperature: record.temperatureC,
      heartRate: record.heartRate,
      respiratoryRate: record.respiratoryRate,
      systolicBp: record.systolicBp,
      diastolicBp: record.diastolicBp,
      bloodPressure: formatBloodPressure(record.systolicBp, record.diastolicBp),
      spo2: record.spo2,
      symptoms: record.symptoms,
      medicalHistory: record.medicalHistory,
      icd10Code: record.icd10Code,
      icd10Name: record.icd10?.nameVi ?? null,
      diagnosisNote: record.diagnosisNote,
      conclusion: record.conclusion,
      status: record.status,
      finalizedAt: record.finalizedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      patient,
      prescription,
      serviceOrders,
    };
  }
}
