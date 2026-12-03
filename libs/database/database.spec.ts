import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateEnv } from '@app/config';
import {
  DatabaseErrorCode,
  classifyDatabaseError,
  redactDatabaseSecrets,
} from './database-error';
import {
  createNestTypeOrmOptions,
  createPostgresDataSourceOptions,
} from './database.options';

const database = {
  url: 'postgresql://db-user:secret@example.test:5432/jobai',
  host: 'example.test',
  port: 5432,
  database: 'jobai',
  user: 'db-user',
  password: 'secret',
};

test('database options enforce safe schema settings', () => {
  const dataSourceOptions = createPostgresDataSourceOptions(database);
  const nestOptions = createNestTypeOrmOptions(database);

  assert.equal(dataSourceOptions.type, 'postgres');
  assert.equal(dataSourceOptions.synchronize, false);
  assert.equal(dataSourceOptions.migrationsRun, false);
  assert.equal(nestOptions.synchronize, false);
  assert.equal(nestOptions.migrationsRun, false);
  assert.equal(nestOptions.autoLoadEntities, true);
  assert.equal(nestOptions.retryAttempts, 0);
  assert.ok(dataSourceOptions.entities);
  assert.ok(dataSourceOptions.migrations);
});

test('missing and malformed database URLs are rejected', () => {
  assert.throws(
    () => validateEnv({}),
    /DATABASE_URL is required/,
  );
  assert.throws(
    () =>
      validateEnv({
        DATABASE_URL: 'https://example.test/database',
        NODE_ENV: 'test',
        REDIS_PORT: '6380',
      }),
    /PostgreSQL connection URL/,
  );
});

test('database errors are classified and secrets are redacted', () => {
  assert.equal(
    classifyDatabaseError({ code: '28P01' }),
    DatabaseErrorCode.AuthFailed,
  );
  assert.equal(
    classifyDatabaseError({ code: 'ECONNREFUSED' }),
    DatabaseErrorCode.ConnectionRefused,
  );
  assert.equal(
    classifyDatabaseError({ code: 'ETIMEDOUT' }),
    DatabaseErrorCode.ConnectionTimeout,
  );
  assert.equal(
    classifyDatabaseError({ code: '3D000' }),
    DatabaseErrorCode.DatabaseNotFound,
  );

  const message = redactDatabaseSecrets(
    'postgresql://user:secret@example.test/db password=secret',
    ['secret'],
  );
  assert.equal(message.includes('secret'), false);
  assert.equal(message.includes('example.test'), true);
});
