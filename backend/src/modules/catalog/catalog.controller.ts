import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { CatalogService } from './catalog.service';
import { Icd10Dto, ServiceDto, SpecialtyDto } from './dto/catalog-response.dto';
import { CreateServiceDto } from './dto/create-service.dto';
import { CreateSpecialtyDto } from './dto/create-specialty.dto';
import { QueryIcd10Dto } from './dto/query-icd10.dto';
import { QueryServicesDto } from './dto/query-services.dto';
import { QuerySpecialtiesDto } from './dto/query-specialties.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { UpdateSpecialtyDto } from './dto/update-specialty.dto';

/**
 * Danh muc chuyen khoa, dich vu va ma benh ICD-10 (TV1-07).
 * GET cong khai cho dat lich / tra cuu; POST/PATCH chi admin, khong co DELETE (BR-17).
 */
@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Public()
  @Get('specialties')
  @ApiOperation({ summary: 'Danh sach chuyen khoa (cong khai)' })
  @ApiOkResponse({ type: [SpecialtyDto] })
  listSpecialties(@Query() query: QuerySpecialtiesDto): Promise<SpecialtyDto[]> {
    return this.catalogService.listSpecialties(query.isActive);
  }

  @Roles(Role.Admin)
  @ApiBearerAuth('access-token')
  @Post('specialties')
  @ApiOperation({ summary: 'Tao chuyen khoa (admin)' })
  @ApiOkResponse({ type: SpecialtyDto })
  createSpecialty(@Body() dto: CreateSpecialtyDto): Promise<SpecialtyDto> {
    return this.catalogService.createSpecialty(dto);
  }

  @Roles(Role.Admin)
  @ApiBearerAuth('access-token')
  @Patch('specialties/:id')
  @ApiOperation({ summary: 'Cap nhat / bat-tat chuyen khoa (admin)' })
  @ApiOkResponse({ type: SpecialtyDto })
  updateSpecialty(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpecialtyDto,
  ): Promise<SpecialtyDto> {
    return this.catalogService.updateSpecialty(id, dto);
  }

  @Public()
  @Get('services')
  @ApiOperation({ summary: 'Danh sach dich vu, loc theo chuyen khoa va loai (cong khai)' })
  @ApiOkResponse({ type: [ServiceDto] })
  listServices(@Query() query: QueryServicesDto): Promise<ServiceDto[]> {
    return this.catalogService.listServices(query);
  }

  @Roles(Role.Admin)
  @ApiBearerAuth('access-token')
  @Post('services')
  @ApiOperation({ summary: 'Tao dich vu (admin)' })
  @ApiOkResponse({ type: ServiceDto })
  createService(@Body() dto: CreateServiceDto): Promise<ServiceDto> {
    return this.catalogService.createService(dto);
  }

  @Roles(Role.Admin)
  @ApiBearerAuth('access-token')
  @Patch('services/:id')
  @ApiOperation({ summary: 'Cap nhat gia / thong tin dich vu (admin)' })
  @ApiOkResponse({ type: ServiceDto })
  updateService(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServiceDto,
  ): Promise<ServiceDto> {
    return this.catalogService.updateService(id, dto);
  }

  @Public()
  @Get('icd10')
  @ApiOperation({ summary: 'Tim ma ICD-10 theo ma hoac ten (khong dau), toi da 20 ket qua' })
  @ApiOkResponse({ type: [Icd10Dto] })
  searchIcd10(@Query() query: QueryIcd10Dto): Promise<Icd10Dto[]> {
    return this.catalogService.searchIcd10(query.q);
  }
}
