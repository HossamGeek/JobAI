import { Module } from '@nestjs/common';
import { AppEnvironment } from '@app/common';
import { ConfigModule } from '@app/config';
import { DatabaseModule } from '@app/database';

@Module({ imports: [ConfigModule, DatabaseModule] })
export class AppModule {
  static readonly environment = AppEnvironment.Development;
}
