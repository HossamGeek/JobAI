import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DependencyProbeService } from './dependency-probe.service';

test('dependency readiness keeps liveness independent from unavailable services', async () => {
  const service = new DependencyProbeService({
    database: { host: '127.0.0.1', port: 1 },
    redis: { host: '127.0.0.1', port: 1 },
  } as never);

  const readiness = await service.checkReadiness(50);

  assert.deepEqual(readiness, {
    ready: false,
    dependencies: { database: 'down', redis: 'down' },
  });
});
