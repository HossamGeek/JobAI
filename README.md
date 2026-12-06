# JobAi

## Phase 1 status

Phase 1 provides safe startup defaults and observable API health state. The API exposes `/health/live` for process liveness and `/health/ready` for PostgreSQL/Redis reachability. Gmail and WhatsApp auto-send flags default to disabled, and no WhatsApp, OpenAI, or Gmail client is initialized.

Phase 2 boundaries: provider clients, outbound sends, queue processing, authenticated dependency checks, domain modules, and production credential management remain deferred. See [docs/phase-1-handoff.md](docs/phase-1-handoff.md).

## Prerequisites

- Node.js `>=20.11.0`
- npm `>=10.2.0`

Check the installed versions before starting:

```sh
node --version
npm --version
```

## Install

From the repository root, install the locked dependencies:

```sh
npm ci
```

No globally installed Nest CLI is required; the npm scripts use the repository's local dependencies.

## Build

Build each application independently:

```sh
npm run build:api
npm run build:gateway
npm run build:worker
```

## Run

Start one application at a time after building it:

```sh
npm run start:api
npm run start:gateway
npm run start:worker
```

The API listens on port `3000` by default. The WhatsApp gateway and worker run as standalone NestJS
application contexts and do not open an HTTP listener.

## Database integration tests

Create a dedicated PostgreSQL database such as `jobai_test`, then set `TEST_DATABASE_URL` explicitly.
It must not be the development `DATABASE_URL` or the `jobai` database. Run the isolated migration and
database wiring checks with:

```sh
npm run test:integration:db
```

The suite fails closed when `TEST_DATABASE_URL` is missing, malformed, unreachable, or not clearly
identified as a test database. It never invokes the development database CLI workflow.

## Continuous integration

GitHub Actions runs the repository checks for pull requests targeting `dev` or `main`, and for pushes to `main`:

```sh
npm ci
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:integration:db
npm run build:all
```

The workflow uses a pinned Node.js LTS version and an ephemeral PostgreSQL service. Branch protection and
required-check configuration remain operator-managed repository settings.


Stop the running application with `Ctrl+C`. This sends `SIGINT`; process managers may use `SIGTERM` for
the same graceful shutdown path.

## Troubleshooting

- **Port 3000 is already in use:** stop the process currently listening on port 3000, then run
  `npm run start:api` again. The gateway and worker do not use this HTTP port.
- **Dependencies are missing:** run `npm ci` from the repository root, then retry the build or start
  command.
- **Node.js or npm version mismatch:** compare `node --version` and `npm --version` with the versions
  in [Prerequisites](#prerequisites), then switch to a supported installation before running `npm ci`.
