# Architecture and File Placement

## Application responsibilities

The repository contains three NestJS application entrypoints. They compose and bootstrap modules; feature
and business logic belongs in `libs/`.

- `apps/api`: public HTTP REST API, including request validation, authentication, and routing.
- `apps/whatsapp-gateway`: standalone process for persistent WhatsApp socket connections and translation
  of inbound and outbound events.
- `apps/worker`: standalone background process for task and queue processing.
- `libs/`: authoritative home for reusable feature and business logic, domain services, entities, and
  shared contracts.

Keep application entrypoints thin. Do not place feature rules, domain services, or persistence contracts
in an app bootstrap file; compose the appropriate library modules there instead.

## Shared and feature-private contracts

Contracts used by multiple applications or features belong in the appropriate public library under
`libs/`. Common application contracts are exported from `libs/common/index.ts`. A contract used by
only one feature stays in that feature's own folder instead of being added to `common`.

Feature libraries must not depend on higher-level application code or introduce circular library
imports. Shared dependencies should point toward lower-level libraries such as `common`.

## Feature file placement

- Entities belong in `feature/entities`.
- DTO classes belong in `feature/dto`.
- Feature-private interfaces, enums, and constants belong in separate files within the feature.
- Service and controller files should consume contracts rather than declare inline interfaces, enums,
  or constants.

## Library layout and public boundaries

Libraries use a flat layout directly below `libs/<library>/`; libraries must not contain a nested
`src/` directory. Each reusable library exposes one public `index.ts`. Consumers should import from
`@app/<library>` or its documented public subpaths rather than reaching into application-relative
paths or private implementation details.

## Enforced dependency boundaries

The repository enforces these directions with `dependency-cruiser` and ESLint:

- Applications may depend on libraries, but one application may not import another application.
- Libraries may depend on lower-level libraries such as `common`, but libraries may never depend on
  application code.
- `libs/common` remains isolated from higher-level feature libraries (`config`, `database`, `error`,
  `queue`, and `validation`).
- Dependencies must not form cycles, bypass a library's public `index.ts`, or use a nested
  `libs/<library>/src/` layout.

Feature-private interfaces, enums, and constants remain valid in dedicated files. The local ESLint
rule `local/no-contract-declarations-in-runtime-files` rejects interface and enum declarations in
`*.service.ts`, `*.controller.ts`, and `*.processor.ts` files (excluding tests), directing those
contracts to feature-private `interfaces/`, `enums/`, or `*.types.ts` files.

## Repository quality commands

Run these commands from the repository root:

```text
npm run format:check
npm run typecheck
npm run lint
npm run arch:check
npm run build:all
npm run test:quality
```

`format:check` is read-only; use `format:write` only when intentionally updating formatting.
