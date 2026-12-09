import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Doctor } from '../doctors/entities/doctor.entity';
import { MedicalRecord } from '../medical-records/entities/medical-record.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { MedicinesModule } from '../medicines/medicines.module';
import { PrescriptionDetail } from './entities/prescription-detail.entity';
import { Prescription } from './entities/prescription.entity';
import { PrescriptionsService } from './prescriptions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Prescription, PrescriptionDetail, MedicalRecord, Doctor, Medicine]),
    MedicinesModule,
  ],
  providers: [PrescriptionsService],
  exports: [PrescriptionsService],
})
export class PrescriptionsModule {}
