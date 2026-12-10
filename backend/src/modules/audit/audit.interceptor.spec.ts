import { CallHandler, ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { AuditMetadata } from '../../common/decorators/audit.decorator';
import { AuditAction, Role } from '../../common/enums';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';

interface MockRequest {
  user?: { id: string; role: Role };
  params: Record<string, string>;
  headers: Record<string, string>;
  ip?: string;
}

function createContext(request: MockRequest): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

interface InterceptorHarness {
  interceptor: AuditInterceptor;
  fetchSnapshot: jest.Mock;
  record: jest.Mock;
  context: ExecutionContext;
}

function createHarness(
  metadata: AuditMetadata | undefined,
  request: MockRequest,
  options: { before?: Record<string, unknown> | null; recordError?: Error } = {},
): InterceptorHarness {
  const fetchSnapshot = jest.fn().mockResolvedValue(options.before ?? null);
  const record = options.recordError
    ? jest.fn().mockRejectedValue(options.recordError)
    : jest.fn().mockResolvedValue(undefined);

  const auditService = { fetchSnapshot, record } as unknown as AuditService;
  const reflector = {
    getAllAndOverride: jest.fn(() => metadata),
  } as unknown as Reflector;

  return {
    interceptor: new AuditInterceptor(reflector, auditService),
    fetchSnapshot,
    record,
    context: createContext(request),
  };
}

function handlerOf(value: unknown): CallHandler & { handle: jest.Mock } {
  const handle = jest.fn(() => of(value) as Observable<unknown>);
  return { handle };
}

const flushBackgroundWrites = (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });

describe('AuditInterceptor', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('bo qua handler khong gan @Audit', async () => {
    const { interceptor, fetchSnapshot, record, context } = createHarness(undefined, {
      params: {},
      headers: {},
    });

    const result = await firstValueFrom(interceptor.intercept(context, handlerOf({ ok: true })));
    await flushBackgroundWrites();

    expect(result).toEqual({ ok: true });
    expect(fetchSnapshot).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('doc before truoc khi handler chay va after tu ket qua tra ve', async () => {
    const responseBody = { id: 'rec-1', status: 'finalized' };
    const handler = handlerOf(responseBody);
    const { interceptor, fetchSnapshot, record, context } = createHarness(
      { action: AuditAction.FinalizeRecord, entity: 'medical_records' },
      {
        user: { id: 'user-1', role: Role.Doctor },
        params: { id: 'rec-1' },
        headers: { 'x-forwarded-for': '198.51.100.20, 10.0.0.2' },
      },
      { before: { id: 'rec-1', status: 'in_progress' } },
    );

    const result = await firstValueFrom(interceptor.intercept(context, handler));
    await flushBackgroundWrites();

    expect(result).toEqual(responseBody);
    expect(fetchSnapshot).toHaveBeenCalledWith('medical_records', 'rec-1');
    expect(fetchSnapshot.mock.invocationCallOrder[0]).toBeLessThan(
      handler.handle.mock.invocationCallOrder[0],
    );
    expect(record).toHaveBeenCalledWith({
      userId: 'user-1',
      action: AuditAction.FinalizeRecord,
      entity: 'medical_records',
      entityId: 'rec-1',
      before: { id: 'rec-1', status: 'in_progress' },
      after: responseBody,
      ip: '198.51.100.20, 10.0.0.2',
    });
  });

  it('khong doc before voi CREATE_RECORD va fallback ip tu request.ip', async () => {
    const { interceptor, fetchSnapshot, record, context } = createHarness(
      { action: AuditAction.CreateRecord, entity: 'medical_records' },
      {
        user: { id: 'user-1', role: Role.Doctor },
        params: { id: 'rec-2' },
        headers: {},
        ip: '127.0.0.1',
      },
    );

    await firstValueFrom(interceptor.intercept(context, handlerOf({ id: 'rec-2' })));
    await flushBackgroundWrites();

    expect(fetchSnapshot).not.toHaveBeenCalled();
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ before: null, ip: '127.0.0.1', after: { id: 'rec-2' } }),
    );
  });

  it('doc lai ban ghi khi handler khong tra du lieu', async () => {
    const { interceptor, fetchSnapshot, record, context } = createHarness(
      { action: AuditAction.PayInvoice, entity: 'invoices' },
      { user: { id: 'user-2', role: Role.Receptionist }, params: { id: 'invoice-1' }, headers: {} },
    );
    fetchSnapshot
      .mockResolvedValueOnce({ id: 'invoice-1', status: 'issued' })
      .mockResolvedValueOnce({ id: 'invoice-1', status: 'paid' });

    await firstValueFrom(interceptor.intercept(context, handlerOf(undefined)));
    await flushBackgroundWrites();

    expect(fetchSnapshot).toHaveBeenCalledTimes(2);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        before: { id: 'invoice-1', status: 'issued' },
        after: { id: 'invoice-1', status: 'paid' },
      }),
    );
  });

  it('loi khi ghi log khong lam hong response', async () => {
    const responseBody = { id: 'user-9', isActive: false };
    const { interceptor, context } = createHarness(
      { action: AuditAction.ToggleUser, entity: 'users' },
      { user: { id: 'admin-1', role: Role.Admin }, params: { id: 'user-9' }, headers: {} },
      { recordError: new Error('db down') },
    );

    await expect(
      firstValueFrom(interceptor.intercept(context, handlerOf(responseBody))),
    ).resolves.toEqual(responseBody);
    await flushBackgroundWrites();
  });

  it('khong ghi log khi handler loi', async () => {
    const { interceptor, record, context } = createHarness(
      { action: AuditAction.CancelInvoice, entity: 'invoices' },
      { user: { id: 'user-2', role: Role.Receptionist }, params: { id: 'invoice-1' }, headers: {} },
    );

    const handler: CallHandler = {
      handle: () => throwError(() => new Error('boom')) as Observable<unknown>,
    };

    await expect(firstValueFrom(interceptor.intercept(context, handler))).rejects.toThrow('boom');
    await flushBackgroundWrites();

    expect(record).not.toHaveBeenCalled();
  });
});
