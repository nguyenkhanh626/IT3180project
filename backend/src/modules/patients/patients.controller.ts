import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CreatePatientDto } from './dto/create-patient.dto';
import { LinkPatientDto } from './dto/link-patient.dto';
import { QueryPatientsDto } from './dto/query-patients.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { PatientsService } from './patients.service';
import { RegistrationService } from './registration.service';

@ApiTags('patients')
@ApiBearerAuth()
@Controller('patients')
export class PatientsController {
  constructor(
    private readonly patientsService: PatientsService,
    private readonly registrationService: RegistrationService,
  ) {}

  @Get()
  @Roles(Role.Receptionist, Role.Doctor, Role.Admin)
  @ApiOperation({ summary: 'Tìm kiếm và phân trang danh sách hồ sơ bệnh nhân' })
  findAll(@Query() query: QueryPatientsDto) {
    return this.patientsService.findAll(query);
  }

  @Get(':id/history')
  @Roles(Role.Patient, Role.Doctor, Role.Admin)
  @ApiOperation({ summary: 'Lịch sử các lượt khám đã hoàn thành của bệnh nhân' })
  getHistory(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() currentUser: AuthUser) {
    return this.patientsService.getHistory(id, currentUser);
  }

  @Get(':id')
  @Roles(Role.Receptionist, Role.Doctor, Role.Patient, Role.Admin)
  @ApiOperation({ summary: 'Xem chi tiết hồ sơ bệnh nhân' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() currentUser: AuthUser) {
    return this.patientsService.findOne(id, currentUser);
  }

  @Post()
  @Roles(Role.Receptionist, Role.Admin)
  @ApiOperation({ summary: 'Tạo hồ sơ bệnh nhân mới' })
  create(@Body() dto: CreatePatientDto) {
    return this.patientsService.create(dto);
  }

  @Post('link')
  @Roles(Role.Patient)
  @ApiOperation({
    summary: 'Liên kết hồ sơ bệnh nhân cho tài khoản đã đăng nhập (BR-07)',
  })
  linkPatient(@CurrentUser() currentUser: AuthUser, @Body() dto: LinkPatientDto) {
    return this.registrationService.linkPatient(currentUser.id, dto);
  }

  @Patch(':id')
  @Roles(Role.Receptionist, Role.Admin)
  @ApiOperation({ summary: 'Cập nhật hồ sơ bệnh nhân' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePatientDto) {
    return this.patientsService.update(id, dto);
  }
}
