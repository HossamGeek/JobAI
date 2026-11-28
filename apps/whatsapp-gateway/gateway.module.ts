import { Module } from '@nestjs/common';
import { ConfigModule } from '@app/config';

@Module({ imports: [ConfigModule] })
export class GatewayModule {}
