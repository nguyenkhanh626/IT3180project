import { Logger } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { AuditAction } from '../../common/enums';
import { AuditService } from './audit.service';
import { AuditLog } from './entities/audit-log.entity';

interface ServiceHarness {
  service: AuditService;
  save: jest.Mock;
  query: jest.Mock;
}

function createHarness(
  options: {
    saveError?: Error;
    queryRows?: Array<Record<string, unknown>>;
    queryError?: Error;
  } = {},
): ServiceHarness {
  const save = options.saveError
    ? jest.fn().mockRejectedValue(options.saveError)
    : jest.fn(async (log: AuditLog) => log);

  const repository = {
    create: jest.fn((input: Partial<AuditLog>) => input as AuditLog),
    save,
  } as unknown as Repository<AuditLog>;

  const query = options.queryError
    ? jest.fn().mockRejectedValue(options.queryError)
    : jest.fn().mockResolvedValue(options.queryRows ?? []);

  const dataSource = { query } as unknown as DataSource;

  return { service: new AuditService(dataSource, repository), save, query };
}

const baseEntry = {
  userId: 'user-1',
  action: AuditAction.PayInvoice,
  entity: 'invoices',
  entityId: 'invoice-1',
};

describe('AuditService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ghi du user_id, action, entity, entity_id, before/after va ip da chuan hoa', async () => {
    const { service, save } = createHarness();

    await service.record({
      ...baseEntry,
      before: { status: 'issued' },
      after: { status: 'paid' },
      ip: '203.0.113.7, 10.0.0.1',
    });

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toMatchObject({
      userId: 'user-1',
      action: AuditAction.PayInvoice,
      entity: 'invoices',
      entityId: 'invoice-1',
      before: { status: 'issued' },
      after: { status: 'paid' },
      ip: '203.0.113.7',
    });
  });

  it('che cac cot nhay cam truoc khi luu JSONB', async () => {
    const { service, save } = createHarness();

    await service.record({
      ...baseEntry,
      entity: 'users',
      entityId: 'user-9',
      before: { password_hash: 'hash-cu', is_active: true },
      after: { passwordHash: 'hash-moi', isActive: false },
    });

    const saved = save.mock.calls[0][0] as AuditLog;
    expect(saved.before).toEqual({ password_hash: '[REDACTED]', is_active: true });
    expect(saved.after).toEqual({ passwordHash: '[REDACTED]', isActive: false });
  });

  it('khong nem loi khi ghi log that bai', async () => {
    const { service } = createHarness({ saveError: new Error('db down') });

    await expect(service.record(baseEntry)).resolves.toBeUndefined();
  });

  it('ip khong hop le duoc luu thanh null, ipv4 kem port duoc cat port', async () => {
    const { service, save } = createHarness();

    await service.record({ ...baseEntry, ip: 'khong-phai-ip' });
    await service.record({ ...baseEntry, ip: '127.0.0.1:5555' });

    expect(save.mock.calls[0][0]).toMatchObject({ ip: null });
    expect(save.mock.calls[1][0]).toMatchObject({ ip: '127.0.0.1' });
  });

  it('fetchSnapshot doc ban ghi theo id va chi cho phep bang trong whitelist', async () => {
    const { service, query } = createHarness({
      queryRows: [{ id: 'rec-1', status: 'in_progress' }],
    });

    await expect(service.fetchSnapshot('medical_records', 'rec-1')).resolves.toEqual({
      id: 'rec-1',
      status: 'in_progress',
    });
    expect(query).toHaveBeenCalledWith('SELECT * FROM "medical_records" WHERE id = $1 LIMIT 1', [
      'rec-1',
    ]);

    await expect(service.fetchSnapshot('users; DROP TABLE users', 'rec-1')).resolves.toBeNull();
    await expect(service.fetchSnapshot('medical_records', null)).resolves.toBeNull();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('fetchSnapshot tra null khi truy van loi', async () => {
    const { service } = createHarness({ queryError: new Error('relation does not exist') });

    await expect(service.fetchSnapshot('invoices', 'invoice-1')).resolves.toBeNull();
  });
});
