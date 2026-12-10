import { Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditAction, Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { InventoryService } from './inventory.service';

@ApiTags('prescriptions')
@ApiBearerAuth()
@Controller('prescriptions')
export class DispenseController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post(':id/dispense')
  @Roles(Role.Pharmacist)
  @Audit(AuditAction.DispensePrescription, 'prescriptions')
  @ApiOperation({ summary: 'Cấp phát thuốc theo FEFO cho đơn đã thanh toán (TV5-05)' })
  dispense(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.inventoryService.dispensePrescription(id, user.id);
  }
}
