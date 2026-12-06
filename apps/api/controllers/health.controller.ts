import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DependencyProbeService } from '@app/config';
import type {
  HealthLiveResponse,
  HealthNotReadyResponse,
  HealthReadyResponse,
} from './health.types';

@Controller('health')
export class HealthController {
  constructor(private readonly dependencyProbe: DependencyProbeService) {}

  @Get('live')
  live(): HealthLiveResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(): Promise<HealthReadyResponse> {
    const readiness = await this.dependencyProbe.checkReadiness();
    const response: HealthReadyResponse = {
      status: readiness.ready ? 'ok' : 'not_ready',
      dependencies: readiness.dependencies,
    };

    if (!readiness.ready) {
      const notReadyResponse: HealthNotReadyResponse = {
        ...response,
        message: 'Required dependencies are unavailable',
      };
      throw new ServiceUnavailableException(notReadyResponse);
    }

    return response;
  }
}
