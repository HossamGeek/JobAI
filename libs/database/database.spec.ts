import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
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
import { CreatePhaseOneProbe1796282218754 } from '../../infrastructure/database/migrations/1796282218754-CreatePhaseOneProbe';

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

test('the CLI data source is a single TypeORM DataSource export', async () => {
  const source = await readFile(
    join(process.cwd(), 'libs/database/data-source.ts'),
    'utf8',
  );
  assert.equal((source.match(/new DataSource|createAppDataSource\(\)/gu) || []).length, 1);
  assert.match(source, /export default createAppDataSource\(\)/u);
});

test('phase one probe migration has exact reversible SQL scope', async () => {
  const queries: string[] = [];
  const queryRunner = {
    query: async (sql: string) => {
      queries.push(sql);
      return [];
    },
  } as never;
  const migration = new CreatePhaseOneProbe1796282218754();

  await migration.up(queryRunner);
  await migration.down(queryRunner);

  assert.equal(queries.length, 2);
  assert.match(queries[0], /CREATE TABLE "phase_one_probe"/u);
  assert.match(queries[0], /"id" uuid NOT NULL DEFAULT gen_random_uuid\(\)/u);
  assert.match(queries[0], /"created_at" TIMESTAMPTZ NOT NULL DEFAULT now\(\)/u);
  assert.match(queries[0], /PRIMARY KEY/u);
  assert.equal(queries[0].includes('CREATE EXTENSION'), false);
  assert.equal(queries[1], 'DROP TABLE IF EXISTS "phase_one_probe"');
});
