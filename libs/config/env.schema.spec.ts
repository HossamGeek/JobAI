import { AppEnvironment } from '@app/common';
import { sanitizeDatabaseUrl, validateEnv } from './env.schema';

declare const describe: (name: string, suite: () => void) => void;
declare const it: (name: string, test: () => void) => void;
declare const expect: (value: unknown) => {
  toThrow(expected?: string | RegExp): void;
  toContain(expected: string): void;
  not: { toContain(expected: string): void };
  toBe(expected: unknown): void;
};

const baseEnv = {
  DATABASE_URL: 'postgresql://jobai:secret@127.0.0.1:5433/jobai',
  NODE_ENV: 'development',
  REDIS_PORT: '6380',
};

describe('validateEnv', () => {
  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({ NODE_ENV: 'development', REDIS_PORT: '6380' })).toThrow(
      'DATABASE_URL',
    );
  });

  it('rejects invalid and out-of-range ports', () => {
    expect(() => validateEnv({ ...baseEnv, REDIS_PORT: 'abc' })).toThrow('REDIS_PORT');
    expect(() => validateEnv({ ...baseEnv, REDIS_PORT: '70000' })).toThrow('REDIS_PORT');
    expect(() => validateEnv({ ...baseEnv, APP_PORT: '0' })).toThrow('APP_PORT');
  });

  it('does not expose database credentials in sanitized diagnostics', () => {
    expect(sanitizeDatabaseUrl(baseEnv.DATABASE_URL)).not.toContain('secret');
    expect(sanitizeDatabaseUrl(baseEnv.DATABASE_URL)).toContain('***');
  });

  it('parses percent-encoded credentials', () => {
    const config = validateEnv({
      ...baseEnv,
      DATABASE_URL: 'postgresql://jobai:p%40ss%3Aword@127.0.0.1:5433/jobai',
    });
    expect(config.database.password).toBe('p@ss:word');
  });

  it('maps valid environment values and defaults', () => {
    const config = validateEnv({ ...baseEnv });
    expect(config.nodeEnv).toBe(AppEnvironment.Development);
    expect(config.appPort).toBe(3000);
    expect(config.redis.host).toBe('127.0.0.1');
    expect(config.database.port).toBe(5433);
  });
});
