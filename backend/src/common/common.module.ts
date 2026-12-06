import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { CounterService } from './services/counter.service';
import { OwnershipService } from './services/ownership.service';

/**
 * Ha tang dung chung (TV1-03): JWT guard toan cuc, roles guard, CounterService,
 * OwnershipService. @Global de module khac inject duoc ma khong can import lai.
 *
 * Thu tu APP_GUARD: JwtAuthGuard chay truoc RolesGuard. JwtModule chi cau hinh
 * secret; module auth (TV1-04) tu truyen expiresIn khi sign token.
 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('jwt.accessSecret'),
      }),
    }),
  ],
  providers: [
    CounterService,
    OwnershipService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [CounterService, OwnershipService, JwtModule],
})
export class CommonModule {}
