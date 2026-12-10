import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditAction, Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CancelInvoiceDto } from './dto/cancel-invoice.dto';
import { PayInvoiceDto } from './dto/pay-invoice.dto';
import { QueryInvoicesDto } from './dto/query-invoices.dto';
import { InvoicesService } from './invoices.service';

@ApiTags('invoices')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @Roles(Role.Receptionist, Role.Admin)
  @ApiOperation({ summary: 'Danh sách hóa đơn theo ngày, trạng thái và từ khóa' })
  findAll(@Query() query: QueryInvoicesDto) {
    return this.invoicesService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.Receptionist, Role.Patient, Role.Admin)
  @ApiOperation({ summary: 'Xem chi tiết hóa đơn (kiểm tra quyền sở hữu)' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() currentUser: AuthUser) {
    return this.invoicesService.findOne(id, currentUser);
  }

  @Post(':id/pay')
  @Roles(Role.Receptionist, Role.Admin)
  @Audit(AuditAction.PayInvoice, 'invoices')
  @ApiOperation({ summary: 'Thu tiền hóa đơn (tiền mặt hoặc chuyển khoản)' })
  pay(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PayInvoiceDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.invoicesService.pay(id, dto, currentUser.id);
  }

  @Post(':id/cancel')
  @Roles(Role.Receptionist, Role.Admin)
  @Audit(AuditAction.CancelInvoice, 'invoices')
  @ApiOperation({ summary: 'Hủy hóa đơn (có thể bỏ phần thuốc và sinh lại hóa đơn)' })
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelInvoiceDto) {
    return this.invoicesService.cancel(id, dto);
  }
}
