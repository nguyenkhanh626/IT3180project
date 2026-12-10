import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditAction, Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { ImportInventoryDto } from './dto/import-inventory.dto';
import { InventoryService } from './inventory.service';

@ApiTags('inventory')
@ApiBearerAuth()
@Controller()
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('medicines/:id/batches')
  @Roles(Role.Pharmacist)
  @ApiOperation({ summary: 'Danh sách lô của thuốc sắp theo hạn dùng tăng dần (TV5-03)' })
  listBatches(@Param('id', ParseUUIDPipe) id: string) {
    return this.inventoryService.listBatchesByMedicine(id);
  }

  @Post('inventory/import')
  @Roles(Role.Pharmacist)
  @Audit(AuditAction.ImportInventory, 'inventory_transactions')
  @ApiOperation({ summary: 'Nhập kho theo lô trong một transaction (TV5-03)' })
  importInventory(@Body() dto: ImportInventoryDto, @CurrentUser() user: AuthUser) {
    return this.inventoryService.importInventory(dto, user.id);
  }

  @Get('inventory/alerts')
  @Roles(Role.Pharmacist, Role.Admin)
  @ApiOperation({ summary: 'Cảnh báo lô cận date (< 90 ngày), đã hết hạn và tồn thấp (TV5-08)' })
  getAlerts() {
    return this.inventoryService.getInventoryAlerts();
  }
}
