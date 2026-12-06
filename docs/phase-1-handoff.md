# Phase 1 handoff

## Scope

Phase 1 establishes a runnable NestJS monorepo with safe configuration, migration-only database wiring, and observable API startup state. Outbound Gmail and WhatsApp sends remain disabled by default. No WhatsApp, OpenAI, or Gmail client is initialized in this phase.

## Safe defaults

`ENABLE_GMAIL_AUTO_SEND` and `ENABLE_WHATSAPP_AUTO_SEND` are parsed as strict booleans and default to `false` when omitted. Invalid values fail configuration validation. Phase 1 has no outbound client or sender that can consume these flags.

## Health contract

- `GET /health/live` returns `{"status":"ok"}` without probing dependencies or exposing configuration.
- `GET /health/ready` probes PostgreSQL and Redis independently. A healthy response is HTTP 200 with `status: "ok"` and dependency states. An unavailable dependency produces HTTP 503 with `status: "not_ready"`, generic safe text, and only `up`/`down` states.
- The API does not initialize TypeORM during Phase 1, so liveness remains available when PostgreSQL or Redis is stopped. Database migrations and TypeORM wiring remain available to isolated database tests and the worker/gateway application contexts.

## Reproducible verification

Run from the repository root after `npm ci`:

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build:all
npm run test:integration:db
```

The integration command requires an isolated `TEST_DATABASE_URL` whose database name contains `test`; it must not point at the development database. CI runs the same checks with an ephemeral PostgreSQL service and no committed deployment credentials.

Local verification completed:

- `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build:all` passed. The quality suite reported 8 passing tests and the compiled unit runner reported 16 passing tests.
- `npm run start:api` with PostgreSQL and Redis pointed at unavailable local ports returned HTTP 200 `{"status":"ok"}` from `/health/live` and HTTP 503 safe dependency states from `/health/ready`; no connection details appeared in the response or startup log.
- `npm run test:integration:db` was attempted but failed closed because `TEST_DATABASE_URL` was not provided. No database integration evidence is claimed for this workspace.

## Security review evidence

- `.gitignore` excludes environment files, logs, sessions, build output, backups, and dumps; documentation remains trackable.
- CI does not print environment variables or credentials.
- Repository source contains no WhatsApp, OpenAI, or Gmail client initialization in Phase 1.
- Health responses contain no connection URL, username, password, token, or exception text.

## Known limitations

- Readiness is a TCP reachability probe, not an authenticated query or Redis command. It can report a listening but misconfigured service as available.
- Worker and gateway business integrations are intentionally deferred. Their Phase 2 startup contract must define queues, WhatsApp session ownership, Gmail/OpenAI clients, retries, and credential handling before any outbound action is enabled.
- CI-hosted service execution and deployment-specific secret management remain operator-owned.

## Phase 2 entry criteria

1. Add authenticated dependency checks and bounded retry/backoff policies.
2. Add domain modules and repositories behind migrations; do not enable TypeORM synchronization.
3. Define outbound provider interfaces and authorization/audit rules before implementing clients.
4. Add integration tests for failure, recovery, and no-send behavior with real provider clients mocked at the boundary.
5. Keep both auto-send flags false until an explicit reviewed rollout enables a provider in a controlled environment.
