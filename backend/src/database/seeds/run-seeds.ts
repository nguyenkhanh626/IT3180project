import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { AppDataSource } from '../data-source';
import { seed as seedUsers } from './01-users.seed';
import { seed as seedCatalog } from './02-catalog.seed';
import { seed as seedDoctors } from './03-doctors.seed';
import { seed as seedPatients } from './04-patients.seed';
import { seed as seedMedicines } from './05-medicines.seed';

type SeedFn = (dataSource: DataSource) => Promise<void>;

interface SeedDefinition {
  name: string;
  run: SeedFn;
}

/**
 * Danh sach seed chay lan luot theo ten file.
 * TV2-TV5 them file seed cho bang cua minh vao day (02-catalog, 03-doctors, ...).
 */
const SEEDS: SeedDefinition[] = [
  { name: '01-users', run: seedUsers },
  { name: '02-catalog', run: seedCatalog },
  { name: '03-doctors', run: seedDoctors },
  { name: '04-patients', run: seedPatients },
  { name: '05-medicines', run: seedMedicines },
];

async function main(): Promise<void> {
  try {
    await AppDataSource.initialize();

    for (const item of SEEDS) {
      console.log(`[seed] -> ${item.name}`);
      await item.run(AppDataSource);
    }

    console.log('[seed] Hoan tat.');
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

void main().catch((error: unknown) => {
  console.error('[seed] That bai:', error);
  process.exitCode = 1;
});
