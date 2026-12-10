import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { UpdateServiceOrderResultDto } from './dto/update-service-order-result.dto';
import { MedicalRecordsService } from './medical-records.service';

@ApiTags('service-orders')
@ApiBearerAuth('access-token')
@Controller('service-orders')
export class ServiceOrdersController {
  constructor(private readonly medicalRecordsService: MedicalRecordsService) {}

  @Patch(':id/result')
  @Roles(Role.Doctor)
  @ApiOperation({
    summary: 'Nhập kết quả cận lâm sàng (chuyển trạng thái ordered -> completed, TV4-08)',
  })
  updateResult(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServiceOrderResultDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.medicalRecordsService.updateServiceOrderResult(id, dto, currentUser);
  }

  @Patch(':id/cancel')
  @Roles(Role.Doctor)
  @ApiOperation({
    summary: 'Hủy chỉ định cận lâm sàng (chuyển trạng thái ordered -> cancelled, TV4-08)',
  })
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() currentUser: AuthUser) {
    return this.medicalRecordsService.cancelServiceOrder(id, currentUser);
  }
}
