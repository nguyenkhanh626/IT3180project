import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import configuration, { DatabaseConfig } from './config/configuration';
import { SnakeNamingStrategy } from './database/snake-naming.strategy';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Uu tien backend/.env, sau do den .env o thu muc goc monorepo.
      envFilePath: ['.env', '../.env'],
      load: [configuration],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService): TypeOrmModuleOptions => {
        const database = configService.getOrThrow<DatabaseConfig>('database');
        const logging: TypeOrmModuleOptions['logging'] = database.logging
          ? ['query', 'error']
          : ['error'];

        return {
          type: 'postgres',
          host: database.host,
          port: database.port,
          username: database.username,
          password: database.password,
          database: database.name,
          entities: [join(__dirname, '**', '*.entity.{ts,js}')],
          migrations: [join(__dirname, 'database', 'migrations', '*.{ts,js}')],
          autoLoadEntities: true,
          namingStrategy: new SnakeNamingStrategy(),
          synchronize: database.synchronize,
          logging,
        };
      },
    }),
    HealthModule,
  ],
})
export class AppModule {}
