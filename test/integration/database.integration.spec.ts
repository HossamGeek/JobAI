import assert from 'node:assert/strict';
import { test } from 'node:test';
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { ConfigModule } from '@app/config';
import {
  DatabaseConnectionError,
  DatabaseModule,
  classifyDatabaseError,
  DatabaseErrorCode,
  redactDatabaseSecrets,
  createAppDataSource,
} from '@app/database';
import { assertIsolatedTestDatabase, loadTestDatabaseConfig } from './database-test-config';
import { withIsolatedTestDataSource, type IsolatedDataSourceContext } from './database-test-setup';

@Module({ imports: [ConfigModule, DatabaseModule] })
class IntegrationRootModule {}

async function expectInitializationFailure(
  rawEnv: Record<string, string | undefined>,
  expectedCode: DatabaseErrorCode,
): Promise<void> {
  const dataSource = createAppDataSource(rawEnv);
  await assert.rejects(
    () => dataSource.initialize(),
    (error: unknown) => {
      assert.equal(classifyDatabaseError(error), expectedCode);
      const message = error instanceof Error ? error.message : String(error);
      assert.equal(message.includes(rawEnv.TEST_DATABASE_URL ?? ''), false);
      return true;
    },
  );
  if (dataSource.isInitialized) {
    await dataSource.destroy();
  }
}

async function expectNestInitializationFailure(
  rawEnv: Record<string, string | undefined>,
  expectedCode: DatabaseErrorCode,
): Promise<void> {
  const saved = {
    DATABASE_URL: process.env.DATABASE_URL,
    NODE_ENV: process.env.NODE_ENV,
    REDIS_PORT: process.env.REDIS_PORT,
  };
  Object.assign(process.env, {
    DATABASE_URL: rawEnv.DATABASE_URL,
    NODE_ENV: rawEnv.NODE_ENV ?? 'test',
    REDIS_PORT: rawEnv.REDIS_PORT ?? '6380',
  });
  try {
    await assert.rejects(
      () =>
        NestFactory.createApplicationContext(IntegrationRootModule as never, {
          logger: false,
          abortOnError: false,
        }),
      (error: unknown) => {
        assert.ok(error instanceof DatabaseConnectionError);
        assert.equal(error.code, expectedCode);
        const message = error instanceof Error ? error.message : String(error);
        assert.equal(message.includes(rawEnv.DATABASE_URL ?? ''), false);
        assert.equal(message.includes('definitely-wrong-password'), false);
        return true;
      },
    );
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function withDatabaseUrl(
  config: IsolatedDataSourceContext,
  mutate: (url: URL) => void,
): Record<string, string | undefined> {
  const url = new URL(config.config.database.url);
  mutate(url);
  return { ...config.config.rawEnv, DATABASE_URL: url.toString() };
}

test('TypeORM migrations support isolated up, repeated up, and down', async () => {
  await withIsolatedTestDataSource(async ({ dataSource }) => {
    assert.equal(dataSource.options.synchronize, false);
    assert.equal(dataSource.options.migrationsRun, false);

    const firstRun = await dataSource.runMigrations();
    assert.equal(firstRun.length, 1);
    const table = await dataSource.query(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'phase_one_probe'
        ORDER BY ordinal_position`,
    );
    assert.deepEqual(
      table.map((column: { column_name: string; data_type: string }) => [
        column.column_name,
        column.data_type,
      ]),
      [
        ['id', 'uuid'],
        ['created_at', 'timestamp with time zone'],
      ],
    );

    const migrationRows = await dataSource.query(`SELECT name FROM "migrations" WHERE name = $1`, [
      'CreatePhaseOneProbe1796282218754',
    ]);
    assert.equal(migrationRows.length, 1);

    const secondRun = await dataSource.runMigrations();
    assert.equal(secondRun.length, 0);
    assert.equal((await dataSource.query(`SELECT 1 FROM "phase_one_probe"`)).length, 0);

    await dataSource.query(`CREATE TABLE "integration_sentinel_probe" ("id" integer PRIMARY KEY)`);
    await dataSource.undoLastMigration();
    assert.equal(
      (
        await dataSource.query(
          `SELECT 1 FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = 'phase_one_probe'`,
        )
      ).length,
      0,
    );
    assert.equal(
      (
        await dataSource.query(`SELECT name FROM "migrations" WHERE name = $1`, [
          'CreatePhaseOneProbe1796282218754',
        ])
      ).length,
      0,
    );
    assert.equal(
      (
        await dataSource.query(
          `SELECT 1 FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = 'phase_one_probe'`,
        )
      ).length,
      0,
    );
    assert.equal(
      (
        await dataSource.query(
          `SELECT 1 FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = 'integration_sentinel_probe'`,
        )
      ).length,
      1,
    );
  });
});

test('Nest DatabaseModule uses the isolated database with schema changes disabled', async () => {
  await withIsolatedTestDataSource({ runMigrations: true }, async ({ config }) => {
    const previous = {
      DATABASE_URL: process.env.DATABASE_URL,
      NODE_ENV: process.env.NODE_ENV,
      REDIS_PORT: process.env.REDIS_PORT,
    };
    Object.assign(process.env, {
      DATABASE_URL: config.database.url,
      NODE_ENV: 'test',
      REDIS_PORT: '6380',
    });
    let application:
      { get<T>(token: new (...args: any[]) => T): T; close(): Promise<void> } | undefined;
    try {
      application = await NestFactory.createApplicationContext(IntegrationRootModule as never, {
        logger: false,
      });
      const dataSource = application.get(DataSource);
      assert.equal(dataSource.options.synchronize, false);
      assert.equal(dataSource.options.migrationsRun, false);
      assert.equal(
        (await dataSource.query('SELECT current_database()'))[0].current_database,
        config.database.database,
      );
      assert.equal(
        (await dataSource.query('SELECT COUNT(*)::int AS count FROM "phase_one_probe"'))[0].count,
        0,
      );
    } finally {
      await application?.close();
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});

test('missing and non-isolated test database configuration fails closed', () => {
  const original = process.env.TEST_DATABASE_URL;
  try {
    delete process.env.TEST_DATABASE_URL;
    assert.throws(() => loadTestDatabaseConfig(), /TEST_DATABASE_URL is required/u);
    assert.throws(
      () =>
        loadTestDatabaseConfig({
          ...process.env,
          NODE_ENV: 'test',
          DATABASE_URL: 'postgresql://jobai:secret@127.0.0.1:5433/jobai',
          TEST_DATABASE_URL: 'postgresql://jobai:secret@127.0.0.1:5433/jobai',
        }),
      /must not target the development database/u,
    );
  } finally {
    if (original === undefined) delete process.env.TEST_DATABASE_URL;
    else process.env.TEST_DATABASE_URL = original;
  }
});

test('malformed test database URLs fail without exposing credentials', () => {
  assert.throws(
    () =>
      loadTestDatabaseConfig({
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://jobai:secret@127.0.0.1:5433/jobai',
        TEST_DATABASE_URL: 'not-a-database-url',
      }),
    (error: unknown) => {
      assert.match(String(error), /TEST_DATABASE_URL/u);
      assert.equal(String(error).includes('secret'), false);
      return true;
    },
  );
});

test('missing database is classified and redacts secrets', async () => {
  await withIsolatedTestDataSource(async (context) => {
    const missingDatabase = withDatabaseUrl(context, (url) => {
      url.pathname = `/missing_jobai_test_${process.pid}`;
    });
    await expectInitializationFailure(missingDatabase, DatabaseErrorCode.DatabaseNotFound);

    const redacted = redactDatabaseSecrets(
      `postgresql://jobai:secret@127.0.0.1:5433/jobai_test password=secret`,
      ['secret'],
    );
    assert.equal(redacted.includes('secret'), false);
  });
});

test('missing server is classified by TypeORM and DatabaseModule', async () => {
  const rawEnv = {
    ...process.env,
    NODE_ENV: 'test',
    REDIS_PORT: '6380',
    DATABASE_URL: 'postgresql://jobai:secret@127.0.0.1:65432/jobai_test',
    TEST_DATABASE_URL: 'postgresql://jobai:secret@127.0.0.1:65432/jobai_test',
  };
  await expectInitializationFailure(rawEnv, DatabaseErrorCode.ConnectionRefused);
  await expectNestInitializationFailure(rawEnv, DatabaseErrorCode.ConnectionRefused);
});

test('wrong database password is classified without leaking credentials', async () => {
  await withIsolatedTestDataSource(async (context) => {
    const wrongPassword = withDatabaseUrl(context, (url) => {
      url.password = 'definitely-wrong-password';
    });
    await expectInitializationFailure(wrongPassword, DatabaseErrorCode.AuthFailed);
  });
});

test('pre-run recovery and finally cleanup remove only test-owned objects', async () => {
  await withIsolatedTestDataSource(async ({ dataSource }) => {
    await dataSource.query(`CREATE TABLE "phase_one_probe" ("id" uuid NOT NULL)`);
    await dataSource.query(`CREATE TABLE "migrations" ("id" integer NOT NULL)`);
  });

  await withIsolatedTestDataSource(async ({ dataSource }) => {
    await dataSource.query(`CREATE TABLE "non_test_owned_probe" ("id" integer PRIMARY KEY)`);
    assert.equal(
      (
        await dataSource.query(
          `SELECT 1 FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name IN ('phase_one_probe', 'migrations')`,
        )
      ).length,
      0,
    );
    await assert.rejects(
      () =>
        withIsolatedTestDataSource(async ({ dataSource: failingDataSource }) => {
          await failingDataSource.query(
            `CREATE TABLE "integration_sentinel_probe" ("id" integer PRIMARY KEY)`,
          );
          throw new Error('intentional assertion failure');
        }),
      /intentional assertion failure/u,
    );
    assert.equal(
      (
        await dataSource.query(
          `SELECT 1 FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = 'non_test_owned_probe'`,
        )
      ).length,
      1,
    );
    await dataSource.query(`DROP TABLE "non_test_owned_probe"`);
  });

  await withIsolatedTestDataSource(async ({ dataSource }) => {
    assert.equal(
      (
        await dataSource.query(
          `SELECT 1 FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = 'integration_sentinel_probe'`,
        )
      ).length,
      0,
    );
  });
});
