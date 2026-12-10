import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditAction, Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { UpsertPrescriptionDto } from '../prescriptions/dto/upsert-prescription.dto';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { CreateServiceOrdersDto } from './dto/create-service-orders.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { MedicalRecordsService } from './medical-records.service';

@ApiTags('medical-records')
@ApiBearerAuth('access-token')
@Controller('medical-records')
export class MedicalRecordsController {
  constructor(
    private readonly medicalRecordsService: MedicalRecordsService,
    private readonly prescriptionsService: PrescriptionsService,
  ) {}

  @Post()
  @Roles(Role.Doctor)
  @Audit(AuditAction.CreateRecord, 'medical_records')
  @ApiOperation({ summary: 'Bắt đầu khám bệnh / mở lại bệnh án từ lịch hẹn (TV4-01)' })
  startExamination(@Body() dto: CreateMedicalRecordDto, @CurrentUser() currentUser: AuthUser) {
    return this.medicalRecordsService.startExamination(dto, currentUser);
  }

  @Get(':id')
  @Roles(Role.Doctor, Role.Patient, Role.Admin)
  @ApiOperation({
    summary: 'Xem chi tiết bệnh án kèm tên ICD-10 và đơn thuốc (TV4-02, BR-16)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() currentUser: AuthUser) {
    return this.medicalRecordsService.findOne(id, currentUser);
  }

  @Patch(':id')
  @Roles(Role.Doctor)
  @Audit(AuditAction.UpdateRecord, 'medical_records')
  @ApiOperation({
    summary: 'Cập nhật sinh hiệu, chẩn đoán ICD-10 và kết luận bệnh án (TV4-02, BR-08, BR-09)',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMedicalRecordDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.medicalRecordsService.update(id, dto, currentUser);
  }

  @Put(':id/prescription')
  @Roles(Role.Doctor)
  @ApiOperation({
    summary: 'Kê đơn / lưu nháp đơn thuốc cho bệnh án kèm cảnh báo tồn kho (TV4-03, BR-15)',
  })
  upsertPrescription(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertPrescriptionDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.prescriptionsService.upsertForMedicalRecord(id, dto, currentUser);
  }

  @Post(':id/finalize')
  @Roles(Role.Doctor)
  @Audit(AuditAction.FinalizeRecord, 'medical_records')
  @ApiOperation({
    summary:
      'Chốt bệnh án: khóa bệnh án, phát hành đơn thuốc, hoàn tất lịch hẹn và sinh hóa đơn trong 1 transaction (TV4-04)',
  })
  finalize(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() currentUser: AuthUser) {
    return this.medicalRecordsService.finalize(id, currentUser);
  }

  @Post(':id/service-orders')
  @Roles(Role.Doctor)
  @ApiOperation({
    summary: 'Chỉ định dịch vụ cận lâm sàng (lab/imaging) kèm snapshot đơn giá (TV4-08, BR-15)',
  })
  createServiceOrders(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateServiceOrdersDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.medicalRecordsService.createServiceOrders(id, dto, currentUser);
  }
}
