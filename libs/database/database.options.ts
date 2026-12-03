import { join } from 'node:path';
import { DataSource } from 'typeorm';
import type { DataSourceOptions } from 'typeorm';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { validateEnv, type DatabaseConfig } from '@app/config';

const entities = join(__dirname, '..', '**', 'entities', '*.entity{.ts,.js}');
const migrations = join(
  __dirname,
  '..',
  '..',
  'infrastructure',
  'database',
  'migrations',
  '*{.ts,.js}',
);

function connectionOptions(database: DatabaseConfig): DataSourceOptions {
  return {
    type: 'postgres',
    host: database.host,
    port: database.port,
    database: database.database,
    username: database.user,
    password: database.password,
    synchronize: false,
    migrationsRun: false,
    entities: [entities],
    migrations: [migrations],
  };
}

export function createPostgresDataSourceOptions(
  database: DatabaseConfig,
): DataSourceOptions {
  return connectionOptions(database);
}

export function createNestTypeOrmOptions(
  database: DatabaseConfig,
): TypeOrmModuleOptions {
  return {
    ...connectionOptions(database),
    autoLoadEntities: true,
    retryAttempts: 0,
  };
}

export function createAppDataSource(
  rawEnv: Record<string, string | undefined> = process.env,
): DataSource {
  const environment = validateEnv(rawEnv);
  return new DataSource(createPostgresDataSourceOptions(environment.database));
}
