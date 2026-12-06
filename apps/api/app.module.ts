import { Module } from '@nestjs/common';
import { AppEnvironment } from '@app/common';
import { ConfigModule } from '@app/config';
import { HealthController } from './controllers/health.controller';

@Module({ imports: [ConfigModule], controllers: [HealthController] })
export class AppModule {
  static readonly environment = AppEnvironment.Development;
}
