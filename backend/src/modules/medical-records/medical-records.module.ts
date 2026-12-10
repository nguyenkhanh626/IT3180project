import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentsModule } from '../appointments/appointments.module';
import { Icd10 } from '../catalog/entities/icd10.entity';
import { Doctor } from '../doctors/entities/doctor.entity';
import { InvoicesModule } from '../invoices/invoices.module';
import { PrescriptionsModule } from '../prescriptions/prescriptions.module';
import { MedicalRecord } from './entities/medical-record.entity';
import { ServiceOrder } from './entities/service-order.entity';
import { MedicalRecordsController } from './medical-records.controller';
import { MedicalRecordsService } from './medical-records.service';
import { TopDiseasesReportController } from './top-diseases-report.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([MedicalRecord, ServiceOrder, Doctor, Icd10]),
    AppointmentsModule,
    InvoicesModule,
    PrescriptionsModule,
  ],
  controllers: [MedicalRecordsController, TopDiseasesReportController],
  providers: [MedicalRecordsService],
  exports: [MedicalRecordsService],
})
export class MedicalRecordsModule {}
