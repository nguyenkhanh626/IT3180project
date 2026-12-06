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
  // Duong dan tuong doi theo __dirname de chay duoc ca 2 truong hop:
  //   local  : ts-node -> src/**/*.entity.ts, src/database/migrations/*.ts
  //   Docker : node    -> dist/**/*.entity.js, dist/database/migrations/*.js
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  namingStrategy: new SnakeNamingStrategy(),
  // Schema duoc quan ly bang migration, khong bao gio bat synchronize.
  synchronize: false,
  logging: process.env.DB_LOGGING === 'true',
};

/**
 * DataSource dung cho TypeORM CLI (migration:generate / migration:run / migration:revert).
 */
export const AppDataSource = new DataSource(options);
