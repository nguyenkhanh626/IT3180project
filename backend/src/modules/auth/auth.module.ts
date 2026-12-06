import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Patient } from '../patients/entities/patient.entity';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';

/**
 * Module auth (TV1-04): dang nhap, refresh, logout, me.
 * JwtService lay tu CommonModule (@Global) - khong can import JwtModule lai.
 */
@Module({
  imports: [TypeOrmModule.forFeature([RefreshToken, Patient]), UsersModule],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
