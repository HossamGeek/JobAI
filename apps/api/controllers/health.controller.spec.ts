import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ServiceUnavailableException } from '@nestjs/common';
import { DependencyProbeService } from '@app/config';
import { HealthController } from './health.controller';

test('health live returns only a liveness status', () => {
  const controller = new HealthController({} as DependencyProbeService);

  assert.deepEqual(controller.live(), { status: 'ok' });
});

test('health ready reports available dependencies', async () => {
  const controller = new HealthController({
    checkReadiness: async () => ({
      ready: true,
      dependencies: { database: 'up', redis: 'up' },
    }),
  } as DependencyProbeService);

  assert.deepEqual(await controller.ready(), {
    status: 'ok',
    dependencies: { database: 'up', redis: 'up' },
  });
});

test('health ready returns a safe unavailable response', async () => {
  const controller = new HealthController({
    checkReadiness: async () => ({
      ready: false,
      dependencies: { database: 'down', redis: 'down' },
    }),
  } as DependencyProbeService);

  await assert.rejects(controller.ready(), (error: unknown) => {
    assert.ok(error instanceof ServiceUnavailableException);
    assert.equal(error.getStatus(), 503);
    assert.deepEqual(error.getResponse(), {
      status: 'not_ready',
      dependencies: { database: 'down', redis: 'down' },
      message: 'Required dependencies are unavailable',
    });
    assert.equal(JSON.stringify(error.getResponse()).includes('postgresql'), false);
    return true;
  });
});
