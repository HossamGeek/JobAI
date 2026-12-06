import { Injectable } from '@nestjs/common';
import { AppEnvironment } from '@app/common';
import { type DatabaseConfig, type EnvConfig, type RedisConfig, validateEnv } from './env.schema';

@Injectable()
export class ConfigService {
  private readonly config: EnvConfig;

  constructor() {
    this.config = validateEnv(process.env);
  }

  get nodeEnv(): AppEnvironment {
    return this.config.nodeEnv;
  }

  get appPort(): number {
    return this.config.appPort;
  }

  get database(): DatabaseConfig {
    return this.config.database;
  }

  get redis(): RedisConfig {
    return this.config.redis;
  }

  get enableGmailAutoSend(): boolean {
    return this.config.enableGmailAutoSend;
  }

  get enableWhatsappAutoSend(): boolean {
    return this.config.enableWhatsappAutoSend;
  }

  get isProduction(): boolean {
    return this.nodeEnv === AppEnvironment.Production;
  }

  get isDevelopment(): boolean {
    return this.nodeEnv === AppEnvironment.Development;
  }
}
