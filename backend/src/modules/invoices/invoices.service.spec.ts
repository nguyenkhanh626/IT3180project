import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import {
  InvoiceItemType,
  InvoiceStatus,
  PaymentMethod,
  PrescriptionStatus,
  Role,
} from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { CounterService } from '../../common/services/counter.service';
import { OwnershipService } from '../../common/services/ownership.service';
import { PrescriptionsService } from '../prescriptions/prescriptions.service';
import { CancelInvoiceDto } from './dto/cancel-invoice.dto';
import { PayInvoiceDto } from './dto/pay-invoice.dto';
import { InvoiceDetail } from './entities/invoice-detail.entity';
import { Invoice } from './entities/invoice.entity';
import { InvoicesService } from './invoices.service';

describe('InvoicesService & DTOs', () => {
  function setupInvoices() {
    const invRepo = {
      findOne: jest.fn(),
      create: jest.fn((data: Partial<Invoice>) => ({ ...data })),
      save: jest.fn(async (entity: Partial<Invoice>) => ({
        id: entity.id ?? 'inv-uuid-1',
        ...entity,
      })),
    };

    const detailRepo = {
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data: Partial<InvoiceDetail>) => ({ ...data })),
      save: jest.fn(async (entities: Array<Partial<InvoiceDetail>>) =>
        entities.map((item, idx) => ({ id: `det-${idx + 1}`, ...item })),
      ),
    };

    const manager = {
      query: jest.fn(),
      getRepository: jest.fn((entity: unknown) => {
        if (entity === Invoice) return invRepo;
        if (entity === InvoiceDetail) return detailRepo;
        throw new Error(`Unexpected repository: ${String(entity)}`);
      }),
    } as unknown as jest.Mocked<EntityManager>;

    const dataSource = {
      query: jest.fn(),
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<unknown>) => cb(manager)),
    } as unknown as jest.Mocked<DataSource>;

    const counterService = {
      next: jest.fn().mockResolvedValue(1),
    } as unknown as jest.Mocked<CounterService>;

    const ownershipService = new OwnershipService();

    const prescriptionsService = {
      cancel: jest.fn().mockResolvedValue({
        id: 'presc-1',
        status: PrescriptionStatus.Cancelled,
      }),
    } as unknown as jest.Mocked<PrescriptionsService>;

    const service = new InvoicesService(
      dataSource,
      invRepo as never,
      detailRepo as never,
      counterService,
      ownershipService,
      prescriptionsService,
    );

    return {
      service,
      invRepo,
      detailRepo,
      manager,
      dataSource,
      counterService,
      prescriptionsService,
    };
  }

  describe('createForVisit', () => {
    it('aggregates consultation + completed service_orders + snapshot medicines with BHYT 80% and saves HD-YYYYMMDD-XXXX', async () => {
      const { service, invRepo, detailRepo, manager, counterService } = setupInvoices();
      const todayCompact = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
      })
        .format(new Date())
        .replace(/-/g, '');
      counterService.next.mockResolvedValueOnce(7);

      invRepo.findOne.mockResolvedValueOnce(null);
      manager.query
        .mockResolvedValueOnce([
          {
            appointmentId: 'appt-1',
            patientId: 'pat-1',
            specialtyId: 'spec-1',
            insuranceCode: 'DN4010123456789',
            insuranceRate: 80,
            insuranceExpiry: '2099-12-31',
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'srv-consult',
            name: 'Khám Nội tổng quát',
            price: '150000',
            insuranceCovered: true,
          },
        ])
        .mockResolvedValueOnce([{ id: 'mr-1' }])
        .mockResolvedValueOnce([
          {
            refId: 'srv-lab',
            name: 'Xét nghiệm máu',
            unitPrice: '100000',
            insuranceCovered: false,
          },
        ])
        .mockResolvedValueOnce([
          {
            refId: 'med-1',
            name: 'Paracetamol 500mg',
            quantity: 10,
            unitPrice: '2000',
            insuranceCovered: true,
          },
        ]);

      const result = await service.createForVisit('appt-1', manager);

      expect(counterService.next).toHaveBeenCalledWith(
        'invoice_code',
        expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        manager,
      );
      expect(result.invoiceCode).toBe(`HD-${todayCompact}-0007`);
      expect(result.status).toBe(InvoiceStatus.Issued);
      expect(result.subtotal).toBe(270000);
      expect(result.insuranceAmount).toBe(136000);
      expect(result.totalAmount).toBe(134000);
      expect(detailRepo.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            itemType: InvoiceItemType.Consultation,
            amount: 150000,
            insuranceAmount: 120000,
          }),
          expect.objectContaining({
            itemType: InvoiceItemType.Service,
            amount: 100000,
            insuranceAmount: 0,
          }),
          expect.objectContaining({
            itemType: InvoiceItemType.Medicine,
            amount: 20000,
            insuranceAmount: 16000,
          }),
        ]),
      );
    });

    it('throws 409 INVOICE_ALREADY_EXISTS if active invoice exists for visit', async () => {
      const { service, invRepo, manager } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({ id: 'existing-inv' });

      await expect(service.createForVisit('appt-1', manager)).rejects.toMatchObject({
        code: ErrorCodes.INVOICE_ALREADY_EXISTS,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('throws 404 APPOINTMENT_NOT_FOUND when appointment does not exist', async () => {
      const { service, invRepo, manager } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce(null);
      manager.query.mockResolvedValueOnce([]);

      await expect(service.createForVisit('missing-appt', manager)).rejects.toMatchObject({
        code: ErrorCodes.APPOINTMENT_NOT_FOUND,
        httpStatus: HttpStatus.NOT_FOUND,
      });
    });
  });

  describe('isPaid', () => {
    it('returns true when a paid invoice exists and false otherwise', async () => {
      const { service, invRepo, manager } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({ id: 'inv-1', status: InvoiceStatus.Paid });
      invRepo.findOne.mockResolvedValueOnce(null);

      await expect(service.isPaid('appt-1', manager)).resolves.toBe(true);
      await expect(service.isPaid('appt-2')).resolves.toBe(false);
    });
  });

  describe('findOne ownership (BR-16)', () => {
    it('throws 403 FORBIDDEN when PATIENT accesses another patient invoice', async () => {
      const { service, dataSource, detailRepo } = setupInvoices();
      dataSource.query.mockResolvedValueOnce([
        {
          id: 'inv-B',
          invoiceCode: 'HD-20261130-0001',
          appointmentId: 'appt-B',
          status: InvoiceStatus.Issued,
          subtotal: '150000',
          insuranceAmount: '0',
          totalAmount: '150000',
          paymentMethod: null,
          paidAt: null,
          cashierId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          patientId: 'patient-B',
          patientCode: 'BN-20261130-0002',
          patientFullName: 'Trần Văn B',
          patientDob: '1992-01-01',
          patientPhone: '0987654321',
          patientAddress: null,
          insuranceCode: null,
          insuranceRate: 0,
          doctorName: 'BS. Lan',
          specialtyName: 'Nội',
          cashierName: null,
        },
      ]);

      await expect(
        service.findOne('inv-B', {
          id: 'user-A',
          role: Role.Patient,
          patientId: 'patient-A',
        }),
      ).rejects.toMatchObject({
        code: ErrorCodes.FORBIDDEN,
        httpStatus: HttpStatus.FORBIDDEN,
      });
      expect(detailRepo.find).not.toHaveBeenCalled();
    });
  });

  describe('pay', () => {
    it('pays an issued invoice when amount matches totalAmount', async () => {
      const { service, invRepo } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({
        id: 'inv-1',
        status: InvoiceStatus.Issued,
        totalAmount: 134000,
      });

      const paid = await service.pay(
        'inv-1',
        { method: PaymentMethod.Transfer, amount: 134000 },
        'cashier-1',
      );

      expect(invRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(paid.status).toBe(InvoiceStatus.Paid);
      expect(paid.paymentMethod).toBe(PaymentMethod.Transfer);
      expect(paid.cashierId).toBe('cashier-1');
      expect(paid.paidAt).toBeInstanceOf(Date);
    });

    it('throws 409 INVALID_TRANSITION when paying an already paid invoice', async () => {
      const { service, invRepo } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({
        id: 'inv-1',
        status: InvoiceStatus.Paid,
        totalAmount: 134000,
      });

      await expect(
        service.pay('inv-1', { method: PaymentMethod.Cash, amount: 134000 }, 'cashier-1'),
      ).rejects.toMatchObject({
        code: ErrorCodes.INVALID_TRANSITION,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('throws 400 INVOICE_AMOUNT_MISMATCH when amount does not match totalAmount', async () => {
      const { service, invRepo } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({
        id: 'inv-1',
        status: InvoiceStatus.Issued,
        totalAmount: 134000,
      });

      await expect(
        service.pay('inv-1', { method: PaymentMethod.Cash, amount: 100000 }, 'cashier-1'),
      ).rejects.toMatchObject({
        code: ErrorCodes.INVOICE_AMOUNT_MISMATCH,
        httpStatus: HttpStatus.BAD_REQUEST,
      });
    });
  });

  describe('cancel (P1)', () => {
    it('cancels issued invoice without dropping medicines when dropMedicines=false', async () => {
      const { service, invRepo, manager } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({
        id: 'inv-1',
        appointmentId: 'appt-1',
        status: InvoiceStatus.Issued,
      });

      const res = await service.cancel('inv-1', {
        reason: 'Lập sai thông tin',
        dropMedicines: false,
      });

      expect(invRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(res.cancelledInvoice.status).toBe(InvoiceStatus.Cancelled);
      expect(res.cancelReason).toBe('Lập sai thông tin');
      expect(res.replacementInvoice).toBeNull();
      expect(manager.query).not.toHaveBeenCalled();
    });

    it('cancels prescription and regenerates invoice without medicines when dropMedicines=true', async () => {
      const { service, invRepo, manager, prescriptionsService } = setupInvoices();
      invRepo.findOne
        .mockResolvedValueOnce({
          id: 'inv-1',
          appointmentId: 'appt-1',
          status: InvoiceStatus.Issued,
        })
        .mockResolvedValueOnce(null);

      manager.query
        // 1. prescription lookup
        .mockResolvedValueOnce([{ id: 'presc-1' }])
        // 2. createForVisit: appointment + doctor + patient
        .mockResolvedValueOnce([
          {
            appointmentId: 'appt-1',
            patientId: 'pat-1',
            specialtyId: 'spec-1',
            insuranceCode: null,
            insuranceRate: 0,
            insuranceExpiry: null,
          },
        ])
        // 3. consultation service
        .mockResolvedValueOnce([
          {
            id: 'srv-consult',
            name: 'Khám Nội',
            price: '150000',
            insuranceCovered: true,
          },
        ])
        // 4. medical_records
        .mockResolvedValueOnce([{ id: 'mr-1' }])
        // 5. completed service_orders
        .mockResolvedValueOnce([]);

      const res = await service.cancel('inv-1', {
        reason: 'Bệnh nhân không mua thuốc tại quầy',
        dropMedicines: true,
      });

      expect(prescriptionsService.cancel).toHaveBeenCalledWith(
        'presc-1',
        manager,
        'Bệnh nhân không mua thuốc tại quầy',
      );
      expect(invRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(res.cancelledInvoice.status).toBe(InvoiceStatus.Cancelled);
      expect(res.replacementInvoice).not.toBeNull();
      expect(res.replacementInvoice!.totalAmount).toBe(150000);
      expect(res.replacementInvoice!.details).toHaveLength(1);
    });

    it('throws 409 when cancelling a paid invoice', async () => {
      const { service, invRepo } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({
        id: 'inv-1',
        status: InvoiceStatus.Paid,
      });

      await expect(service.cancel('inv-1', { reason: 'Hủy nhầm' })).rejects.toMatchObject({
        code: ErrorCodes.INVALID_TRANSITION,
        httpStatus: HttpStatus.CONFLICT,
      });
    });

    it('throws 400 VALIDATION_ERROR when cancel reason is whitespace-only', async () => {
      const { service, invRepo } = setupInvoices();
      invRepo.findOne.mockResolvedValueOnce({
        id: 'inv-1',
        appointmentId: 'appt-1',
        status: InvoiceStatus.Issued,
      });

      await expect(service.cancel('inv-1', { reason: '   ' })).rejects.toMatchObject({
        code: ErrorCodes.VALIDATION_ERROR,
        httpStatus: HttpStatus.BAD_REQUEST,
      });
    });
  });

  describe('findAll', () => {
    it('trims query and escapes ILIKE wildcards when searching invoices', async () => {
      const { service, dataSource } = setupInvoices();
      dataSource.query.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      await service.findAll({ q: '  HD_100%  ', page: 1, limit: 20, skip: 0 });

      expect(dataSource.query).toHaveBeenNthCalledWith(1, expect.stringContaining("ESCAPE '\\'"), [
        '%HD\\_100\\%%',
      ]);
    });
  });

  describe('getRevenueReport (TV3-12)', () => {
    it('aggregates daily revenue and breakdown by itemType', async () => {
      const { service, dataSource } = setupInvoices();
      dataSource.query
        .mockResolvedValueOnce([
          {
            date: '2026-12-01',
            invoiceCount: '2',
            subtotal: '400000',
            insuranceAmount: '160000',
            totalAmount: '240000',
          },
        ])
        .mockResolvedValueOnce([
          {
            date: '2026-12-01',
            itemType: InvoiceItemType.Consultation,
            amount: '100000',
          },
          {
            date: '2026-12-01',
            itemType: InvoiceItemType.Medicine,
            amount: '140000',
          },
        ]);

      const report = await service.getRevenueReport({
        from: '2026-12-01',
        to: '2026-12-07',
      });

      expect(report.from).toBe('2026-12-01');
      expect(report.to).toBe('2026-12-07');
      expect(report.summary).toEqual({
        invoiceCount: 2,
        subtotal: 400000,
        insuranceAmount: 160000,
        totalAmount: 240000,
        byType: {
          consultation: 100000,
          service: 0,
          medicine: 140000,
        },
      });
      expect(report.daily).toHaveLength(1);
    });

    it('throws 400 INVALID_DATE_RANGE when from > to', async () => {
      const { service } = setupInvoices();

      await expect(
        service.getRevenueReport({ from: '2026-12-10', to: '2026-12-01' }),
      ).rejects.toMatchObject({
        code: ErrorCodes.INVALID_DATE_RANGE,
        httpStatus: HttpStatus.BAD_REQUEST,
      });
    });
  });

  describe('PayInvoiceDto & CancelInvoiceDto validation', () => {
    it('rejects negative amount or invalid payment method', async () => {
      const dto = plainToInstance(PayInvoiceDto, {
        method: 'crypto',
        amount: -10,
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toEqual(expect.arrayContaining(['method', 'amount']));
    });

    it('rejects empty cancel reason', async () => {
      const dto = plainToInstance(CancelInvoiceDto, {
        reason: '',
        dropMedicines: true,
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('reason');
    });

    it('rejects whitespace-only cancel reason', async () => {
      const dto = plainToInstance(CancelInvoiceDto, {
        reason: '   ',
        dropMedicines: false,
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('reason');
    });
  });
});
