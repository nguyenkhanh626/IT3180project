import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { QueryTopDiseasesDto } from './dto/query-top-diseases.dto';
import { MedicalRecordsService } from './medical-records.service';

@ApiTags('reports')
@ApiBearerAuth('access-token')
@Controller('reports')
export class TopDiseasesReportController {
  constructor(private readonly medicalRecordsService: MedicalRecordsService) {}

  @Get('top-diseases')
  @Roles(Role.Admin)
  @ApiOperation({
    summary: 'Báo cáo top bệnh theo mã ICD-10 của các bệnh án đã chốt (TV4-07)',
  })
  getTopDiseases(@Query() query: QueryTopDiseasesDto) {
    return this.medicalRecordsService.getTopDiseasesReport(query);
  }
}
