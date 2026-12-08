import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { QueryMedicinesDto } from './dto/query-medicines.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { MedicinesService } from './medicines.service';

@ApiTags('medicines')
@ApiBearerAuth()
@Controller('medicines')
export class MedicinesController {
  constructor(private readonly medicinesService: MedicinesService) {}

  @Get()
  @Roles(Role.Pharmacist, Role.Doctor)
  @ApiOperation({ summary: 'Danh sách / tìm kiếm thuốc kèm tồn kho khả dụng (TV5-01)' })
  findAll(@Query() query: QueryMedicinesDto) {
    return this.medicinesService.findAll(query);
  }

  @Get('categories')
  @Roles(Role.Pharmacist, Role.Doctor)
  @ApiOperation({ summary: 'Danh sách nhóm thuốc dùng cho bộ lọc' })
  findCategories() {
    return this.medicinesService.findCategories();
  }

  @Get(':id')
  @Roles(Role.Pharmacist, Role.Doctor)
  @ApiOperation({ summary: 'Chi tiết một thuốc kèm tồn kho khả dụng' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.medicinesService.findOne(id);
  }

  @Post()
  @Roles(Role.Pharmacist)
  @ApiOperation({ summary: 'Thêm thuốc mới vào danh mục (TV5-01)' })
  create(@Body() dto: CreateMedicineDto) {
    return this.medicinesService.create(dto);
  }

  @Patch(':id')
  @Roles(Role.Pharmacist)
  @ApiOperation({ summary: 'Cập nhật thông tin thuốc hoặc ngừng kinh doanh (TV5-01, BR-17)' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMedicineDto) {
    return this.medicinesService.update(id, dto);
  }
}
