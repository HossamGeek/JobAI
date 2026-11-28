import { Module } from '@nestjs/common';
import { AppEnvironment } from '@app/common';
import { ConfigModule } from '@app/config';

@Module({ imports: [ConfigModule] })
export class AppModule {
  static readonly environment = AppEnvironment.Development;
}
