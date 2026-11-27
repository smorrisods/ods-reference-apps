![A depiction of the lower petal of the Ontario Trillium logo, stylized in the colours of the Ontario Design System](readme-assets/ods-hero-banner.png 'Ontario Design System Hero Banner')

# Ontario Design System Reference Apps

[![Node.js](https://img.shields.io/badge/node-24.22.3-339933?logo=node.js&logoColor=white)](./.nvmrc)

This repository contains a reference implementation of a small, fictional community centre service: the Trillium Community Centre.

The service is built in three frameworks (React, Next.js and Angular) the way a product team would build it with the Ontario Design System. The code is public so that other teams can read it, learn from it and copy it.

## Status

The workspace contains private placeholders for the apps and supporting services. The apps, API contract and mock API are not implemented yet.

## Workspace

Use Node `24.22.3` from [`.nvmrc`](./.nvmrc) and pnpm `11.25.0`, as specified by `packageManager` in [`package.json`](./package.json). The supported engine ranges are Node 24 and pnpm 11. Verify `node --version` and `pnpm --version` before running commands; the pnpm executable on `PATH` must also be version `11.25.0` for nested workspace scripts. Install workspace dependencies with `pnpm install --frozen-lockfile`.

| Location | Package | Purpose |
| --- | --- | --- |
| `apps/react` | `@ods-reference/react` | React app placeholder |
| `apps/nextjs` | `@ods-reference/nextjs` | Next.js app placeholder |
| `apps/angular` | `@ods-reference/angular` | Angular app placeholder |
| `services/api` | `@ods-reference/api` | Independently owned API contract placeholder, not a server |
| `services/mock-api` | `@ods-reference/mock-api` | Mock API placeholder |

`examples/playwright/` is reserved for future use and is not a workspace package or test runner.

Run `pnpm lint`, `pnpm test:unit` or `pnpm build` from the root to invoke the corresponding interface in all five packages. To invoke one package directly, use `pnpm --filter @ods-reference/react lint`, `pnpm --filter @ods-reference/react test:unit` or `pnpm --filter @ods-reference/react build`, replacing the package name as needed.

The experimental `pnpm lint:boundaries` command uses `eslint-plugin-boundaries` to check app and service source imports; `pnpm test:boundaries` exercises representative cases. The prototype covers app-to-app, app-to-mock, service-to-app, service framework/ODS, and API type-only boundaries, including TypeScript path aliases. It does not check dependency ownership in package manifests or enforce that API imports use declared public exports; those still require separate checks if this approach is retained. The app and service package lint, unit-test and build commands remain placeholders. No development server is provided.

## Documentation

- Visit our [Component Developer Documentation](https://designsystem.ontario.ca/developer-docs/) for more information about the npm packages and each available component.
- Visit our [Ontario Design System Guidance](https://designsystem.ontario.ca/) for more information about the Ontario Design System and its best practices.

See the [implementation log](./docs/implementation-log.md) for foundation decisions and validation.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for how to propose changes. Feedback about the Ontario Design System itself should be filed with the Design System team in Jira rather than as a GitHub issue.

## Licence

This project is licensed under the [Apache License 2.0](./LICENSE).
