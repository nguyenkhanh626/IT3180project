import { Logger } from '@nestjs/common';
import { DataSource, FindOperator, Repository } from 'typeorm';
import { AuditAction, Role } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { QueryAuditLogsDto } from './dto/query-audit-logs.dto';
import { AuditService } from './audit.service';
import { AuditLog } from './entities/audit-log.entity';
import { User } from '../users/entities/user.entity';

interface ServiceHarness {
  service: AuditService;
  save: jest.Mock;
  query: jest.Mock;
  findAndCount: jest.Mock;
}

function createHarness(
  options: {
    saveError?: Error;
    queryRows?: Array<Record<string, unknown>>;
    queryError?: Error;
    logs?: AuditLog[];
    total?: number;
  } = {},
): ServiceHarness {
  const save = options.saveError
    ? jest.fn().mockRejectedValue(options.saveError)
    : jest.fn(async (log: AuditLog) => log);

  const findAndCount = jest.fn().mockResolvedValue([options.logs ?? [], options.total ?? 0]);

  const repository = {
    create: jest.fn((input: Partial<AuditLog>) => input as AuditLog),
    save,
    findAndCount,
  } as unknown as Repository<AuditLog>;

  const query = options.queryError
    ? jest.fn().mockRejectedValue(options.queryError)
    : jest.fn().mockResolvedValue(options.queryRows ?? []);

  const dataSource = { query } as unknown as DataSource;

  return { service: new AuditService(dataSource, repository), save, query, findAndCount };
}

function makeQuery(overrides: Partial<QueryAuditLogsDto> = {}): QueryAuditLogsDto {
  return Object.assign(new QueryAuditLogsDto(), overrides);
}

function makeActor(overrides: Partial<User> = {}): User {
  return Object.assign(
    {
      id: '11111111-1111-1111-1111-111111111111',
      username: 'letan1',
      passwordHash: 'hash',
      fullName: 'Le tan Mot',
      email: null,
      phone: null,
      role: Role.Receptionist,
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    } as User,
    overrides,
  );
}

function makeLog(overrides: Partial<AuditLog> = {}): AuditLog {
  return Object.assign(
    {
      id: '22222222-2222-2222-2222-222222222222',
      userId: makeActor().id,
      user: makeActor(),
      action: AuditAction.PayInvoice,
      entity: 'invoices',
      entityId: 'invoice-1',
      before: { status: 'issued' },
      after: { status: 'paid' },
      ip: '203.0.113.7',
      createdAt: new Date('2026-11-01T03:00:00Z'),
    } as AuditLog,
    overrides,
  );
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

  describe('findAll', () => {
    it('loc theo entity/action/actorId, sap xep moi nhat truoc va phan trang', async () => {
      const { service, findAndCount } = createHarness({ logs: [makeLog()], total: 21 });

      const result = await service.findAll(
        makeQuery({
          page: 2,
          limit: 10,
          entity: 'invoices',
          action: AuditAction.PayInvoice,
          actorId: '11111111-1111-1111-1111-111111111111',
          entityId: 'invoice-1',
        }),
      );

      expect(findAndCount).toHaveBeenCalledTimes(1);
      const options = findAndCount.mock.calls[0][0];
      expect(options.where).toMatchObject({
        entity: 'invoices',
        action: AuditAction.PayInvoice,
        userId: '11111111-1111-1111-1111-111111111111',
        entityId: 'invoice-1',
      });
      expect(options.relations).toEqual({ user: true });
      expect(options.order).toEqual({ createdAt: 'DESC' });
      expect(options.skip).toBe(10);
      expect(options.take).toBe(10);

      expect(result.meta).toEqual({ total: 21, page: 2, limit: 10, totalPages: 3 });
      expect(result.data[0]).toMatchObject({
        id: '22222222-2222-2222-2222-222222222222',
        action: AuditAction.PayInvoice,
        entity: 'invoices',
        entityId: 'invoice-1',
        actor: {
          id: '11111111-1111-1111-1111-111111111111',
          username: 'letan1',
          fullName: 'Le tan Mot',
          role: Role.Receptionist,
        },
      });
      expect(result.data[0].actor).not.toHaveProperty('passwordHash');
    });

    it('khong truyen dieu kien nao khi khong loc va tra totalPages = 0 khi rong', async () => {
      const { service, findAndCount } = createHarness({ logs: [], total: 0 });

      const result = await service.findAll(makeQuery());

      expect(findAndCount.mock.calls[0][0].where).toEqual({});
      expect(result).toEqual({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });
    });

    it('doi from/to sang moc gio Asia/Ho_Chi_Minh va bao gom ca ngay to', async () => {
      const { service, findAndCount } = createHarness();

      await service.findAll(makeQuery({ from: '2026-11-01', to: '2026-11-01' }));

      const createdAt = findAndCount.mock.calls[0][0].where.createdAt as FindOperator<Date>;
      expect(createdAt.type).toBe('between');
      expect(createdAt.value).toEqual([
        new Date('2026-11-01T00:00:00+07:00'),
        new Date('2026-11-01T23:59:59.999+07:00'),
      ]);

      const { service: serviceFrom, findAndCount: fromSpy } = createHarness();
      await serviceFrom.findAll(makeQuery({ from: '2026-11-01' }));
      expect((fromSpy.mock.calls[0][0].where.createdAt as FindOperator<Date>).type).toBe(
        'moreThanOrEqual',
      );

      const { service: serviceTo, findAndCount: toSpy } = createHarness();
      await serviceTo.findAll(makeQuery({ to: '2026-11-30' }));
      const toOperator = toSpy.mock.calls[0][0].where.createdAt as FindOperator<Date>;
      expect(toOperator.type).toBe('lessThan');
      expect(toOperator.value).toEqual(new Date('2026-12-01T00:00:00+07:00'));
    });

    it('nem INVALID_DATE_RANGE khi from lon hon to va khong truy van DB', async () => {
      const { service, findAndCount } = createHarness();

      await expect(
        service.findAll(makeQuery({ from: '2026-11-02', to: '2026-11-01' })),
      ).rejects.toMatchObject({ code: ErrorCodes.INVALID_DATE_RANGE });
      expect(findAndCount).not.toHaveBeenCalled();
    });

    it('actor = null khi tai khoan thuc hien da bi xoa, van giu before/after va ip', async () => {
      const { service } = createHarness({
        logs: [makeLog({ user: null, userId: null })],
        total: 1,
      });

      const result = await service.findAll(makeQuery());

      expect(result.data[0]).toMatchObject({
        actor: null,
        userId: null,
        before: { status: 'issued' },
        after: { status: 'paid' },
        ip: '203.0.113.7',
      });
      expect(result.meta.totalPages).toBe(1);
    });
  });
});
