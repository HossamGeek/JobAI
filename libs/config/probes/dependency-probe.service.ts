import { Injectable } from '@nestjs/common';
import { createConnection, Socket } from 'node:net';
import { ConfigService } from '../config.service';
import type { DependencyReadiness } from './dependency-readiness.interface';

@Injectable()
export class DependencyProbeService {
  private static readonly DEFAULT_TIMEOUT_MS = 3000;

  constructor(private readonly config: ConfigService) {}

  async checkReadiness(
    timeoutMs = DependencyProbeService.DEFAULT_TIMEOUT_MS,
  ): Promise<DependencyReadiness> {
    const [database, redis] = await Promise.all([
      this.probePostgres(timeoutMs),
      this.probeRedis(timeoutMs),
    ]);
    return {
      ready: database && redis,
      dependencies: {
        database: database ? 'up' : 'down',
        redis: redis ? 'up' : 'down',
      },
    };
  }

  probePostgres(timeoutMs = DependencyProbeService.DEFAULT_TIMEOUT_MS): Promise<boolean> {
    return this.probe(this.config.database.host, this.config.database.port, timeoutMs);
  }

  probeRedis(timeoutMs = DependencyProbeService.DEFAULT_TIMEOUT_MS): Promise<boolean> {
    return this.probe(this.config.redis.host, this.config.redis.port, timeoutMs);
  }

  private probe(host: string, port: number, timeoutMs: number): Promise<boolean> {
    const { promise, resolve } = Promise.withResolvers<boolean>();
    const socket: Socket = createConnection({ host, port });
    let settled = false;
    const finish = (available: boolean): void => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      socket.destroy();
      resolve(available);
    };

    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    return promise;
  }
}
