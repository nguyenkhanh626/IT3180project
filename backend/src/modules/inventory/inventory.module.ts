import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvoicesModule } from '../invoices/invoices.module';
import { MedicineBatch } from '../medicines/entities/medicine-batch.entity';
import { Medicine } from '../medicines/entities/medicine.entity';
import { PrescriptionsModule } from '../prescriptions/prescriptions.module';
import { DispenseController } from './dispense.controller';
import { InventoryTransaction } from './entities/inventory-transaction.entity';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { MedicineReportController } from './medicine-report.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Medicine, MedicineBatch, InventoryTransaction]),
    InvoicesModule,
    PrescriptionsModule,
  ],
  controllers: [InventoryController, DispenseController, MedicineReportController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
