import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AppEnvironment } from '@app/common';
import { sanitizeDatabaseUrl, validateEnv } from './env.schema';

const baseEnv = {
  DATABASE_URL: 'postgresql://jobai:secret@127.0.0.1:5433/jobai',
  NODE_ENV: 'development',
  REDIS_PORT: '6380',
};

test('validateEnv requires DATABASE_URL', () => {
  assert.throws(
    () => validateEnv({ NODE_ENV: 'development', REDIS_PORT: '6380' }),
    /DATABASE_URL/u,
  );
});

test('validateEnv rejects invalid and out-of-range ports', () => {
  assert.throws(() => validateEnv({ ...baseEnv, REDIS_PORT: 'abc' }), /REDIS_PORT/u);
  assert.throws(() => validateEnv({ ...baseEnv, REDIS_PORT: '70000' }), /REDIS_PORT/u);
  assert.throws(() => validateEnv({ ...baseEnv, APP_PORT: '0' }), /APP_PORT/u);
});

test('sanitizeDatabaseUrl does not expose database credentials', () => {
  const sanitized = sanitizeDatabaseUrl(baseEnv.DATABASE_URL);
  assert.equal(sanitized.includes('secret'), false);
  assert.match(sanitized, /\*\*\*/u);
});

test('validateEnv parses percent-encoded credentials', () => {
  const config = validateEnv({
    ...baseEnv,
    DATABASE_URL: 'postgresql://jobai:p%40ss%3Aword@127.0.0.1:5433/jobai',
  });
  assert.equal(config.database.password, 'p@ss:word');
});

test('validateEnv defaults outbound auto-send flags to false', () => {
  const config = validateEnv({ ...baseEnv });

  assert.equal(config.enableGmailAutoSend, false);
  assert.equal(config.enableWhatsappAutoSend, false);
});

test('validateEnv parses explicit outbound auto-send flags', () => {
  const config = validateEnv({
    ...baseEnv,
    ENABLE_GMAIL_AUTO_SEND: 'true',
    ENABLE_WHATSAPP_AUTO_SEND: 'false',
  });

  assert.equal(config.enableGmailAutoSend, true);
  assert.equal(config.enableWhatsappAutoSend, false);
  assert.throws(
    () => validateEnv({ ...baseEnv, ENABLE_GMAIL_AUTO_SEND: 'yes' }),
    /ENABLE_GMAIL_AUTO_SEND must be true or false/u,
  );
});

test('validateEnv maps valid environment values and defaults', () => {
  const config = validateEnv({ ...baseEnv });
  assert.equal(config.nodeEnv, AppEnvironment.Development);
  assert.equal(config.appPort, 3000);
  assert.equal(config.redis.host, '127.0.0.1');
  assert.equal(config.database.port, 5433);
});
