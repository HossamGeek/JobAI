import { Global, Module } from '@nestjs/common';
import { ConfigService } from './config.service';
import { DependencyProbeService } from './probes/dependency-probe.service';

@Global()
@Module({
  providers: [ConfigService, DependencyProbeService],
  exports: [ConfigService, DependencyProbeService],
})
export class ConfigModule {}
