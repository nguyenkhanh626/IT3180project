import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PrescriptionsModule } from '../prescriptions/prescriptions.module';
import { InvoiceDetail } from './entities/invoice-detail.entity';
import { Invoice } from './entities/invoice.entity';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { RevenueReportController } from './revenue-report.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Invoice, InvoiceDetail]),
    forwardRef(() => PrescriptionsModule),
  ],
  controllers: [InvoicesController, RevenueReportController],
  providers: [InvoicesService],
  exports: [InvoicesService],
})
export class InvoicesModule {}
