import { DataSource, EntityManager } from 'typeorm';
import { CounterService } from './counter.service';

/**
 * Fake DataSource mo phong bang daily_counters: giu Map<(date|key), value> va tang
 * theo dung ngu nghia INSERT ... ON CONFLICT DO UPDATE ... RETURNING (atomic).
 * Test nay kiem tra hop dong cua service; tinh atomic that su do PostgreSQL dam bao
 * (co the bo sung integration test voi DB that khi can).
 */
function createFakeDataSource(): { dataSource: DataSource; store: Map<string, number> } {
  const store = new Map<string, number>();

  const query = jest.fn(async (_sql: string, params: [string, string]) => {
    const [date, key] = params;
    const mapKey = `${date}|${key}`;
    const value = (store.get(mapKey) ?? 0) + 1;
    store.set(mapKey, value);
    return [{ value }];
  });

  return { dataSource: { query } as unknown as DataSource, store };
}

describe('CounterService', () => {
  it('sinh 50 so khac nhau khi goi song song cung key/ngay', async () => {
    const { dataSource, store } = createFakeDataSource();
    const service = new CounterService(dataSource);

    const results = await Promise.all(
      Array.from({ length: 50 }, () => service.next('queue:doctor-1', '2026-12-06')),
    );

    expect(results).toHaveLength(50);
    expect(new Set(results).size).toBe(50);
    expect([...results].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 50 }, (_, index) => index + 1),
    );
    expect(store.get('2026-12-06|queue:doctor-1')).toBe(50);
  });

  it('bo dem doc lap theo key va theo ngay', async () => {
    const { dataSource } = createFakeDataSource();
    const service = new CounterService(dataSource);

    expect(await service.next('patient_code', '2026-12-06')).toBe(1);
    expect(await service.next('invoice_code', '2026-12-06')).toBe(1);
    expect(await service.next('patient_code', '2026-12-07')).toBe(1);
    expect(await service.next('patient_code', '2026-12-06')).toBe(2);
  });

  it('dung manager duoc truyen vao thay cho dataSource khi chay trong transaction', async () => {
    const { dataSource } = createFakeDataSource();
    const service = new CounterService(dataSource);
    const managerQuery = jest.fn().mockResolvedValue([{ value: 7 }]);
    const manager = { query: managerQuery } as unknown as EntityManager;

    const value = await service.next('queue:doctor-2', '2026-12-06', manager);

    expect(value).toBe(7);
    expect(managerQuery).toHaveBeenCalledTimes(1);
  });
});
