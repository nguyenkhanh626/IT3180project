import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/decorators/audit.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditAction, Role } from '../../common/enums';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AdminUserDto, PaginatedUsersDto } from './dto/user-response.dto';
import { UsersService } from './users.service';

/**
 * Quan tri tai khoan nhan vien (TV1-06). Chi vai tro admin duoc phep truy cap.
 */
@ApiTags('users')
@ApiBearerAuth('access-token')
@Roles(Role.Admin)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sach tai khoan (loc vai tro, phan trang)' })
  @ApiOkResponse({ type: PaginatedUsersDto })
  list(@Query() query: QueryUsersDto): Promise<PaginatedUsersDto> {
    return this.usersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiet mot tai khoan' })
  @ApiOkResponse({ type: AdminUserDto })
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminUserDto> {
    return this.usersService.findDetailById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Tao tai khoan nhan vien' })
  @ApiOkResponse({ type: AdminUserDto })
  create(@Body() dto: CreateUserDto): Promise<AdminUserDto> {
    return this.usersService.create(dto);
  }

  @Patch(':id')
  @Audit(AuditAction.ToggleUser, 'users')
  @ApiOperation({ summary: 'Cap nhat thong tin / khoa - mo khoa tai khoan' })
  @ApiOkResponse({ type: AdminUserDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<AdminUserDto> {
    return this.usersService.update(id, dto);
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dat lai mat khau tai khoan' })
  async resetPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
  ): Promise<{ success: boolean }> {
    await this.usersService.resetPassword(id, dto);
    return { success: true };
  }
}
