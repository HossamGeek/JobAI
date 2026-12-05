import { Injectable, OnModuleInit } from '@nestjs/common';
import { createConnection, Socket } from 'node:net';
import { ConfigService } from '../config.service';

@Injectable()
export class DependencyProbeService implements OnModuleInit {
  private static readonly DEFAULT_TIMEOUT_MS = 3000;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    await this.probePostgres();
    await this.probeRedis();
  }

  async probePostgres(timeoutMs = DependencyProbeService.DEFAULT_TIMEOUT_MS): Promise<boolean> {
    return this.probe(
      'PostgreSQL',
      this.config.database.host,
      this.config.database.port,
      timeoutMs,
    );
  }

  async probeRedis(timeoutMs = DependencyProbeService.DEFAULT_TIMEOUT_MS): Promise<boolean> {
    return this.probe('Redis', this.config.redis.host, this.config.redis.port, timeoutMs);
  }

  private probe(
    dependency: string,
    host: string,
    port: number,
    timeoutMs: number,
  ): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const socket: Socket = createConnection({ host, port });
      let settled = false;
      const finish = (error?: Error): void => {
        if (settled) return;
        settled = true;
        socket.removeAllListeners();
        socket.destroy();
        if (error) {
          reject(new Error(`${dependency} is unreachable at ${host}:${port}: ${error.message}`));
        } else {
          resolve(true);
        }
      };

      socket.setTimeout(timeoutMs, () =>
        finish(new Error(`connection timed out after ${timeoutMs}ms`)),
      );
      socket.once('connect', () => finish());
      socket.once('error', (error) => finish(error));
    });
  }
}
