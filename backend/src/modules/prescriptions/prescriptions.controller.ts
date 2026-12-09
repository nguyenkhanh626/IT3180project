import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { QueryPrescriptionsDto } from './dto/query-prescriptions.dto';
import { PrescriptionsService } from './prescriptions.service';

@ApiTags('prescriptions')
@ApiBearerAuth('access-token')
@Controller('prescriptions')
export class PrescriptionsController {
  constructor(private readonly prescriptionsService: PrescriptionsService) {}

  @Get()
  @Roles(Role.Pharmacist)
  @ApiOperation({
    summary: 'Danh sách đơn thuốc cho dược sĩ kèm trạng thái thanh toán hóa đơn (TV4-05)',
  })
  findAll(@Query() query: QueryPrescriptionsDto) {
    return this.prescriptionsService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.Pharmacist, Role.Doctor, Role.Patient, Role.Admin)
  @ApiOperation({
    summary: 'Chi tiết đơn thuốc kèm tên thuốc, đơn vị và tồn khả dụng (TV4-05, BR-16)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() currentUser: AuthUser) {
    return this.prescriptionsService.findOne(id, currentUser);
  }
}
