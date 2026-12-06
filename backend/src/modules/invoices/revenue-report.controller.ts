import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { DateRangeDto } from '../../common/dto/date-range.dto';
import { Role } from '../../common/enums';
import { InvoicesService } from './invoices.service';

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
export class RevenueReportController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get('revenue')
  @Roles(Role.Admin)
  @ApiOperation({ summary: 'Báo cáo doanh thu theo ngày và theo loại dịch vụ (TV3-12)' })
  getRevenue(@Query() query: DateRangeDto) {
    return this.invoicesService.getRevenueReport(query);
  }
}
