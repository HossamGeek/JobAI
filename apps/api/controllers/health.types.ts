import type { DependencyReadiness } from '@app/config';

export interface HealthLiveResponse {
  readonly status: 'ok';
}

export interface HealthReadyResponse {
  readonly status: 'ok' | 'not_ready';
  readonly dependencies: DependencyReadiness['dependencies'];
}

export interface HealthNotReadyResponse extends HealthReadyResponse {
  readonly message: 'Required dependencies are unavailable';
}
