import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { AppointmentsService } from './appointments.service';
import { CancelAppointmentDto } from './dto/cancel-appointment.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { CreateWalkInDto } from './dto/create-walkin.dto';

@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Roles(Role.Patient, Role.Receptionist, Role.Admin)
  @Post()
  create(
    @Body() dto: CreateAppointmentDto,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.appointmentsService.create(dto, user);
  }

  @Roles(Role.Patient, Role.Receptionist, Role.Doctor, Role.Admin)
  @Get()
  findAll(
    @CurrentUser() user: { id: string; role: Role },
    @Query('date') date?: string,
    @Query('doctorId') doctorId?: string,
    @Query('status') status?: string,
  ) {
    return this.appointmentsService.findAll(user, { date, doctorId, status });
  }

  @Roles(Role.Receptionist, Role.Admin)
  @Patch(':id/confirm')
  confirm(@Param('id') id: string) {
    return this.appointmentsService.confirm(id);
  }

  @Roles(Role.Patient, Role.Receptionist, Role.Admin)
  @Patch(':id/cancel')
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelAppointmentDto,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.appointmentsService.cancel(id, dto, user);
  }

  @Roles(Role.Receptionist, Role.Admin)
  @Patch(':id/check-in')
  checkIn(@Param('id') id: string) {
    return this.appointmentsService.checkIn(id);
  }

  @Roles(Role.Receptionist, Role.Admin)
  @Post('walk-in')
  createWalkIn(
    @Body() dto: CreateWalkInDto,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.appointmentsService.createWalkIn(dto, user);
  }

  @Roles(Role.Receptionist, Role.Admin)
  @Patch(':id/no-show')
  markNoShow(@Param('id') id: string) {
    return this.appointmentsService.markNoShow(id);
  }
}