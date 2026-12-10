import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import configuration, { DatabaseConfig } from './config/configuration';
import { CommonModule } from './common/common.module';
import { SnakeNamingStrategy } from './database/snake-naming.strategy';
import { HealthModule } from './health/health.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { DoctorsModule } from './modules/doctors/doctors.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { MedicalRecordsModule } from './modules/medical-records/medical-records.module';
import { MedicinesModule } from './modules/medicines/medicines.module';
import { PatientsModule } from './modules/patients/patients.module';
import { PrescriptionsModule } from './modules/prescriptions/prescriptions.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Uu tien backend/.env, sau do den .env o thu muc goc monorepo.
      envFilePath: ['.env', '../.env'],
      load: [configuration],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService): TypeOrmModuleOptions => {
        const database = configService.getOrThrow<DatabaseConfig>('database');
        const logging: TypeOrmModuleOptions['logging'] = database.logging
          ? ['query', 'error']
          : ['error'];

        return {
          type: 'postgres',
          host: database.host,
          port: database.port,
          username: database.username,
          password: database.password,
          database: database.name,
          // Ho tro ca local (src/**/*.entity.ts) va Docker production (dist/**/*.entity.js).
          entities: [join(__dirname, '**', '*.entity.{ts,js}')],
          migrations: [join(__dirname, 'database', 'migrations', '*.{ts,js}')],
          autoLoadEntities: true,
          namingStrategy: new SnakeNamingStrategy(),
          // Schema chi thay doi qua migration (TV1-02) => luon tat synchronize,
          // ke ca khi bien moi truong DB_SYNCHRONIZE bi bat, de tranh DB lech migration.
          synchronize: false,
          logging,
        };
      },
    }),
    CommonModule,
    HealthModule,
    // AuditInterceptor toan cuc (chi hoat dong voi handler gan @Audit).
    AuditModule,
    AuthModule,
    UsersModule,
    PatientsModule,
    InvoicesModule,
    CatalogModule,
    DoctorsModule,
    AppointmentsModule,
    MedicinesModule,
    InventoryModule,
    MedicalRecordsModule,
    PrescriptionsModule,
  ],
})
export class AppModule {}
