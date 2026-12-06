export interface DatabaseConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  name: string;
  synchronize: boolean;
  logging: boolean;
}

export interface SwaggerConfig {
  enabled: boolean;
  title: string;
  description: string;
  version: string;
}

export interface JwtConfig {
  accessSecret: string;
  accessTtl: string;
  refreshSecret: string;
  refreshTtl: string;
}

export interface AppConfiguration {
  env: string;
  port: number;
  apiPrefix: string;
  timezone: string;
  corsOrigin: boolean | string[];
  database: DatabaseConfig;
  swagger: SwaggerConfig;
  jwt: JwtConfig;
}

const toInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const toBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined || value === '') {
    return fallback;
  }
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

const parseCorsOrigin = (value: string | undefined): boolean | string[] => {
  if (!value || value === '*') {
    return true;
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
};

export default (): AppConfiguration => ({
  env: process.env.NODE_ENV ?? 'development',
  port: toInt(process.env.PORT, 3000),
  apiPrefix: process.env.API_PREFIX ?? 'api',
  timezone: process.env.TZ ?? 'Asia/Ho_Chi_Minh',
  corsOrigin: parseCorsOrigin(process.env.CORS_ORIGIN),
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: toInt(process.env.DB_PORT, 5432),
    username: process.env.DB_USERNAME ?? 'hospital',
    password: process.env.DB_PASSWORD ?? 'hospital_secret',
    name: process.env.DB_NAME ?? 'hospital_db',
    synchronize: toBool(process.env.DB_SYNCHRONIZE, false),
    logging: toBool(process.env.DB_LOGGING, false),
  },
  swagger: {
    enabled: toBool(process.env.SWAGGER_ENABLED, true),
    title: 'API He thong Quan ly Kham Chua Benh',
    description: 'Tai lieu API backend NestJS cho he thong quan ly kham chua benh (IT3180).',
    version: process.env.APP_VERSION ?? '0.1.0',
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev_access_secret_change_me',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret_change_me',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
});
