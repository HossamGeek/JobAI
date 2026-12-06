export type DependencyStatus = 'up' | 'down';

export interface DependencyReadiness {
  readonly ready: boolean;
  readonly dependencies: {
    readonly database: DependencyStatus;
    readonly redis: DependencyStatus;
  };
}
