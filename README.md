![A depiction of the lower petal of the Ontario Trillium logo, stylized in the colours of the Ontario Design System](readme-assets/ods-hero-banner.png 'Ontario Design System Hero Banner')

# Ontario Design System Reference Apps

[![Node.js](https://img.shields.io/badge/node-24.22.3-339933?logo=node.js&logoColor=white)](./.nvmrc)

This repository contains a reference implementation of a small, fictional community centre service: the Trillium Community Centre.

The service is built in three frameworks (React, Next.js and Angular) the way a product team would build it with the Ontario Design System. The code is public so that other teams can read it, learn from it and copy it.

## Status

The workspace contains a working React/Vite proof app, Next.js and Angular placeholders, and an OpenAPI contract with shared MSW handlers for `GET /programs`. The React app fetches and renders programmes with Ontario Design System components, using the shared mock worker in development and shared Node handlers in its tests. The API package remains a contract, not a running server.

## Workspace

Use Node `24.22.3` from [`.nvmrc`](./.nvmrc) and pnpm `11.25.0`, as specified by `packageManager` in [`package.json`](./package.json). The supported engine ranges are Node 24 and pnpm 11. Verify `node --version` and `pnpm --version` before running commands; the pnpm executable on `PATH` must also be version `11.25.0` for nested workspace scripts. Install workspace dependencies with `pnpm install --frozen-lockfile`.

| Location | Package | Purpose |
| --- | --- | --- |
| `apps/react` | `@ods-reference/react` | React/Vite proof app |
| `apps/nextjs` | `@ods-reference/nextjs` | Next.js app placeholder |
| `apps/angular` | `@ods-reference/angular` | Angular app placeholder |
| `services/api` | `@ods-reference/api` | OpenAPI contract and generated TypeScript types; not a server |
| `services/mock-api` | `@ods-reference/mock-api` | Shared MSW handlers, browser worker starter and Node test server |

`examples/playwright/` is reserved for future use and is not a workspace package or test runner.

Run `pnpm lint`, `pnpm test:unit` or `pnpm build` from the root to invoke the corresponding command in all five packages. The API package generates types from `services/api/openapi.yaml` and type-checks its contract test; the mock API package builds its TypeScript handlers and tests `GET /programs` with MSW. The React app provides Vite development, lint/type-check, unit-test and production-build commands; the Next.js and Angular app commands remain placeholders. For focused checks, use `pnpm --filter @ods-reference/react lint`, `pnpm --filter @ods-reference/react test:unit` or `pnpm --filter @ods-reference/react build`, substituting `dev` to start the React app.

The mock API exposes `@ods-reference/mock-api/browser` with configurable worker options for each app's base path, and `@ods-reference/mock-api/testing` for Node tests. Only the React app currently registers the browser worker, and its Vite development server is app-specific. The experimental `pnpm lint:boundaries` command uses `eslint-plugin-boundaries` to check app and service source imports; `pnpm test:boundaries` exercises representative cases. The prototype covers app-to-app, app-to-mock, service-to-app, service framework/ODS, and API type-only boundaries, including TypeScript path aliases, with a narrow exception for the React development bootstrap and tests. It does not check dependency ownership in package manifests or enforce that API imports use declared public exports; those still require separate checks if this approach is retained.

## Documentation

- Visit our [Component Developer Documentation](https://designsystem.ontario.ca/developer-docs/) for more information about the npm packages and each available component.
- Visit our [Ontario Design System Guidance](https://designsystem.ontario.ca/) for more information about the Ontario Design System and its best practices.

See the [implementation log](./docs/implementation-log.md) for foundation decisions and validation.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for how to propose changes. Feedback about the Ontario Design System itself should be filed with the Design System team in Jira rather than as a GitHub issue.

## Licence

This project is licensed under the [Apache License 2.0](./LICENSE).
