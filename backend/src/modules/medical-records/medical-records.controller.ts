import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditAction, Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { MedicalRecordsService } from './medical-records.service';

@ApiTags('medical-records')
@ApiBearerAuth('access-token')
@Controller('medical-records')
export class MedicalRecordsController {
  constructor(private readonly medicalRecordsService: MedicalRecordsService) {}

  @Post()
  @Roles(Role.Doctor)
  @Audit(AuditAction.CreateRecord, 'medical_records')
  @ApiOperation({ summary: 'Bắt đầu khám bệnh / mở lại bệnh án từ lịch hẹn (TV4-01)' })
  startExamination(@Body() dto: CreateMedicalRecordDto, @CurrentUser() currentUser: AuthUser) {
    return this.medicalRecordsService.startExamination(dto, currentUser);
  }
}
