module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: { pathNot: '^node_modules' },
      to: { circular: true },
    },
    {
      name: 'no-api-to-other-app',
      severity: 'error',
      from: { path: '^apps/api/' },
      to: { path: '^apps/(?!api/)' },
    },
    {
      name: 'no-gateway-to-other-app',
      severity: 'error',
      from: { path: '^apps/whatsapp-gateway/' },
      to: { path: '^apps/(?!whatsapp-gateway/)' },
    },
    {
      name: 'no-worker-to-other-app',
      severity: 'error',
      from: { path: '^apps/worker/' },
      to: { path: '^apps/(?!worker/)' },
    },
    {
      name: 'no-lib-to-app',
      severity: 'error',
      from: { path: '^libs/' },
      to: { path: '^apps/' },
    },
    {
      name: 'common-isolation',
      severity: 'error',
      from: { path: '^libs/common/' },
      to: { path: '^libs/(config|database|error|queue|validation)/' },
    },
    {
      name: 'no-app-deep-lib-imports',
      severity: 'error',
      from: { path: '^apps/' },
      to: { path: '^libs/[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-cross-lib-deep-imports',
      severity: 'error',
      from: { path: '^libs/common/' },
      to: { path: '^libs/(?!common/)[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-cross-lib-deep-imports',
      severity: 'error',
      from: { path: '^libs/config/' },
      to: { path: '^libs/(?!config/)[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-cross-lib-deep-imports',
      severity: 'error',
      from: { path: '^libs/database/' },
      to: { path: '^libs/(?!database/)[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-cross-lib-deep-imports',
      severity: 'error',
      from: { path: '^libs/error/' },
      to: { path: '^libs/(?!error/)[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-cross-lib-deep-imports',
      severity: 'error',
      from: { path: '^libs/queue/' },
      to: { path: '^libs/(?!queue/)[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-cross-lib-deep-imports',
      severity: 'error',
      from: { path: '^libs/validation/' },
      to: { path: '^libs/(?!validation/)[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-future-lib-deep-imports',
      severity: 'error',
      from: { path: '^libs/(?!common/|config/|database/|error/|queue/|validation/)[^/]+/' },
      to: { path: '^libs/[^/]+/(?!index\\.ts$)' },
    },
    {
      name: 'no-nested-lib-src',
      severity: 'error',
      from: { pathNot: '^node_modules' },
      to: { path: '^libs/[^/]+/src/' },
    },
  ],
  options: {
    tsConfig: {
      fileName: 'tsconfig.json',
    },
    doNotFollow: {
      path: '(^|/)(node_modules|dist|dist-test|coverage|\\.agent[^/]*|\\.opencode|\\.delegate|\\.omp|infrastructure/automation|mdPlanFiles|backups)(/|$)',
    },
    exclude: '(^|/)(node_modules|dist|dist-test|coverage)(/|$)',
  },
};
