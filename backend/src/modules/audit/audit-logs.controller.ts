import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { AuditService } from './audit.service';
import { PaginatedAuditLogsDto } from './dto/audit-log-response.dto';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto';

/**
 * Man xem audit log (TV1-13). Chi vai tro admin duoc phep truy cap.
 *
 * Handler nay khong gan @Audit nen viec doc nhat ky khong tu sinh them ban ghi.
 */
@ApiTags('audit-logs')
@ApiBearerAuth('access-token')
@Roles(Role.Admin)
@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sach nhat ky thao tac (loc entity, action, nguoi dung, thoi gian)',
  })
  @ApiOkResponse({ type: PaginatedAuditLogsDto })
  list(@Query() query: QueryAuditLogsDto): Promise<PaginatedAuditLogsDto> {
    return this.auditService.findAll(query);
  }
}
