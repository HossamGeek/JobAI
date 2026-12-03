import { Module } from '@nestjs/common';
import { AppEnvironment } from '@app/common';
import { ConfigModule } from '@app/config';
import { DatabaseModule } from '@app/database';

@Module({ imports: [ConfigModule, DatabaseModule] })
export class WorkerModule {
  static readonly environment = AppEnvironment.Test;
}
