import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { QueryTopMedicinesDto } from './dto/query-top-medicines.dto';
import { InventoryService } from './inventory.service';

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
export class MedicineReportController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('top-medicines')
  @Roles(Role.Admin)
  @ApiOperation({ summary: 'Báo cáo top thuốc đã cấp phát theo số lượng và doanh thu (TV5-10)' })
  getTopMedicines(@Query() query: QueryTopMedicinesDto) {
    return this.inventoryService.getTopMedicinesReport(query);
  }
}
