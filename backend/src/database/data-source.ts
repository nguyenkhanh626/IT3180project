import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SnakeNamingStrategy } from './snake-naming.strategy';

// Ho tro ca 2 truong hop: chay trong backend/ (doc ../.env) hoac da co backend/.env.
loadEnv({ path: '../.env' });
loadEnv({ path: '.env' });

const options: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME ?? 'hospital',
  password: process.env.DB_PASSWORD ?? 'hospital_secret',
  database: process.env.DB_NAME ?? 'hospital_db',
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  namingStrategy: new SnakeNamingStrategy(),
  synchronize: false,
  logging: process.env.DB_LOGGING === 'true',
};

/**
 * DataSource dung cho TypeORM CLI (migration:generate / migration:run / migration:revert).
 */
export const AppDataSource = new DataSource(options);

export default AppDataSource;
