import { createAppDataSource } from '@app/database';
import type { DataSource } from 'typeorm';
import {
  assertIsolatedTestDatabase,
  loadTestDatabaseConfig,
  type TestDatabaseConfig,
} from './database-test-config';

const TEST_OWNED_TABLES = [
  'phase_one_probe',
  'migrations',
  'integration_sentinel_probe',
] as const;

export async function cleanupTestOwnedObjects(
  dataSource: DataSource,
): Promise<void> {
  for (const table of TEST_OWNED_TABLES) {
    await dataSource.query(`DROP TABLE IF EXISTS "${table}"`);
  }
}

export interface IsolatedDataSourceContext {
  readonly dataSource: DataSource;
  readonly config: TestDatabaseConfig;
}

export interface IsolatedDataSourceOptions {
  readonly runMigrations?: boolean;
}

export async function withIsolatedTestDataSource<T>(
  optionsOrCallback:
    | IsolatedDataSourceOptions
    | ((context: IsolatedDataSourceContext) => Promise<T>),
  maybeCallback?: (context: IsolatedDataSourceContext) => Promise<T>,
): Promise<T> {
  const options =
    typeof optionsOrCallback === 'function' ? {} : optionsOrCallback;
  const callback =
    typeof optionsOrCallback === 'function' ? optionsOrCallback : maybeCallback;
  if (!callback) {
    throw new Error('An isolated database callback is required');
  }
  const config = loadTestDatabaseConfig();
  assertIsolatedTestDatabase(config.database);
  const dataSource = createAppDataSource(config.rawEnv);

  try {
    await dataSource.initialize();
    assertIsolatedTestDatabase(config.database);
    await cleanupTestOwnedObjects(dataSource);
    if (options.runMigrations) {
      await dataSource.runMigrations();
    }
    return await callback({ dataSource, config });
  } finally {
    if (dataSource.isInitialized) {
      try {
        await cleanupTestOwnedObjects(dataSource);
      } finally {
        await dataSource.destroy();
      }
    }
  }
}
