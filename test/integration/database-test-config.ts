import { validateEnv, type DatabaseConfig } from '@app/config';
import { redactDatabaseSecrets } from '@app/database';

export interface TestDatabaseConfig {
  readonly database: DatabaseConfig;
  readonly rawEnv: Record<string, string | undefined>;
}

function requiredTestDatabaseUrl(
  rawEnv: Record<string, string | undefined>,
): string {
  const value = rawEnv.TEST_DATABASE_URL?.trim();
  if (!value) {
    throw new Error('TEST_DATABASE_URL is required and must be an isolated test database');
  }
  return value;
}

function databaseNameFromUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return decodeURIComponent(url.pathname.slice(1));
  } catch {
    return undefined;
  }
}

export function assertIsolatedTestDatabase(database: DatabaseConfig): void {
  const name = database.database.toLowerCase();
  if (name === 'jobai' || !name.includes('test')) {
    throw new Error(
      'TEST_DATABASE_URL must identify a dedicated database whose name contains "test"',
    );
  }
}

export function loadTestDatabaseConfig(
  rawEnv: Record<string, string | undefined> = process.env,
): TestDatabaseConfig {
  const testUrl = requiredTestDatabaseUrl(rawEnv);
  const testDatabaseName = databaseNameFromUrl(testUrl);
  if (!testDatabaseName) {
    throw new Error('TEST_DATABASE_URL is not a valid PostgreSQL connection URL');
  }

  const developmentDatabaseName = rawEnv.DATABASE_URL
    ? databaseNameFromUrl(rawEnv.DATABASE_URL)
    : undefined;
  if (
    testDatabaseName.toLowerCase() === 'jobai' ||
    (developmentDatabaseName &&
      testDatabaseName.toLowerCase() === developmentDatabaseName.toLowerCase())
  ) {
    throw new Error(
      'TEST_DATABASE_URL must not target the development database',
    );
  }

  const testEnvironment = {
    ...rawEnv,
    DATABASE_URL: testUrl,
    NODE_ENV: rawEnv.NODE_ENV ?? 'test',
    REDIS_PORT: rawEnv.REDIS_PORT ?? '6380',
  };
  let database: DatabaseConfig;
  try {
    database = validateEnv(testEnvironment).database;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error(
        `TEST_DATABASE_URL is invalid: ${redactDatabaseSecrets(error.message, [
          testUrl,
        ])}`,
      );
    }
    throw new Error('TEST_DATABASE_URL is invalid');
  }

  assertIsolatedTestDatabase(database);
  return {
    database,
    rawEnv: testEnvironment,
  };
}
