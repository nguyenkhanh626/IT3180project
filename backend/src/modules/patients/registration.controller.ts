import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { RegisterPatientDto } from './dto/register-patient.dto';
import { RegistrationService } from './registration.service';

@ApiTags('auth')
@Controller('auth')
export class RegistrationController {
  constructor(private readonly registrationService: RegistrationService) {}

  @Public()
  @Post('register')
  @ApiOperation({
    summary: 'Đăng ký tài khoản bệnh nhân và tự động liên kết hồ sơ (BR-07)',
  })
  register(@Body() dto: RegisterPatientDto) {
    return this.registrationService.register(dto);
  }
}
