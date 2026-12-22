![A depiction of the lower petal of the Ontario Trillium logo, stylized in the colours of the Ontario Design System](readme-assets/ods-hero-banner.png 'Ontario Design System Hero Banner')

# Ontario Design System Reference Apps

[![Node.js](https://img.shields.io/badge/node-24.22.3-339933?logo=node.js&logoColor=white)](./.nvmrc)

This repository contains a reference implementation of a small, fictional community centre service: the Trillium Community Centre.

The service is built in three frameworks (React, Next.js and Angular) the way a product team would build it with the Ontario Design System. The code is public so that other teams can read it, learn from it and copy it.

## UX/UI Design Considerations (reviewed on Dec. 10, 2026)

- use what exists today before creating custom
- use ODS-GAP or ODS-WORKAROUND comment prefixes to note custom work and areas to follow up on
- landing page is excluded from build (designed to demo flow)
- clarify any states that are unclear
- all programs will link to the same program detail (Cooking Club)

### DS Components in Dev Queue

- header to be enhanced with badge and sub menus
- breadcrumbs (formal DS component is in dev queue, add when ready)

### Reference App Custom Components

- graphic banners
- program class cards
- horizontal program category list (home page)
- program filter + facet lists
- search result items (programs)

## Status

The workspace contains React/Vite, Next.js and Angular proof apps, and an OpenAPI contract and typed client with shared MSW examples for all contract operations. Each app includes an API diagnostics view that displays request summaries and mock responses, including bilingual sample strings and simulated donation success and decline. The API package is not a running server; program filters are illustrative only, translations are limited to sample content, and donations do not process or persist payment data. See the [API package README](./services/api/README.md).

The provisional shared content source and its validation are in [`content/`](./content/README.md). The shared MSW handlers consume it for all contract operations, and each app bundles bilingual page copy and a shared program illustration with base-path-aware asset URLs. Sveltia is available as a local-only editor; it is not included in production apps.

Each app's content build also prepares local nested English and French JSON dictionaries. Angular bundles them with `@ngx-translate/core`; React and Next.js use `i18next` and `react-i18next`. All three use generated image metadata separately.

## Workspace

Use Node `24.22.3` from [`.nvmrc`](./.nvmrc) and pnpm `11.25.0`, as specified by `packageManager` in [`package.json`](./package.json). The supported engine ranges are Node 24 and pnpm 11. Verify `node --version` and `pnpm --version` before running commands; the pnpm executable on `PATH` must also be version `11.25.0` for nested workspace scripts. Install workspace dependencies with `pnpm install --frozen-lockfile`.

Installation also sets up the local Husky `commit-msg` hook, which checks messages with the same conventional commitlint preset as ODS. See [CONTRIBUTING.md](./CONTRIBUTING.md#commit-messages) for the repository's additional writing guidance and the hook's limitations.

The [development container](./.devcontainer/README.md) provides the pinned Node, pnpm and Playwright environment with Linux dependencies isolated from the host checkout. It is the primary workflow for each app's visual tests.

| Location            | Package                   | Purpose                                                          |
| ------------------- | ------------------------- | ---------------------------------------------------------------- |
| `apps/react`        | `@ods-reference/react`    | React/Vite proof app                                             |
| `apps/nextjs`       | `@ods-reference/nextjs`   | Next.js App Router proof app                                     |
| `apps/angular`      | `@ods-reference/angular`  | Angular CLI proof app                                            |
| `services/api`      | `@ods-reference/api`      | OpenAPI contract, generated types and typed client; not a server |
| `services/mock-api` | `@ods-reference/mock-api` | Shared MSW handlers, browser worker starter and Node test server |

`examples/playwright/` is reserved for future use and is not a workspace package or test runner.

Run `pnpm lint:content` to validate the shared content and `pnpm test:content` to exercise its validator; these also run in root lint and unit tests respectively.

The shared-content workflow runs validation, content guardrail tests and mock behaviour/integration tests on pull requests and pushes to `main`. In Sveltia, audience IDs and contract-defined choices are protected while labels remain editable; program audiences use a relationship selector. Use `pnpm content:edit-collection-ids --preview` before renaming an ID in any shared collection or adding a label-only entry such as an audience or category. See the [collection ID workflow](./content/README.md#audience-identifiers-and-contract-choices) for apply tokens, recovery and concurrency limits.

Run `pnpm content:editor` to serve the local Sveltia editor at `http://127.0.0.1:4177/admin/index.html`. Open it in Chrome, Edge or another Chromium-based browser, choose **Work with Local Repository**, and select this repository's root folder. The editor saves separate content-section files, media files and their metadata locally without committing or pushing. After adding or editing images, save open content edits and run `pnpm content:sync-assets` without editing concurrently, review the Git diff, validate with `pnpm lint:content`, and commit manually when ready. See [shared content](./content/README.md#registering-shared-images) for metadata fields and handling renames or removals. The CMS interface is served only by this loopback command and is not copied into app builds. It loads Sveltia from its CDN, so the editor needs an internet connection.

Run `pnpm api:explorer` and open [the local API explorer](http://127.0.0.1:4178/) to browse the OpenAPI contract or execute requests against the browser mock. Stop it with Ctrl+C. The tool builds the shared mock from the current content first; restart it after content changes. It is local development tooling, not a deployed API. Donations are simulated: never enter real payment or personal information, since Swagger displays request bodies and generated curl commands. See the [API explorer guide](./services/api/README.md#local-api-explorer) for locale selection, browser requirements and tests.

Run `pnpm lint`, `pnpm test:unit` or `pnpm build` from the root to invoke the corresponding command in the five app and service packages. App unit tests include their browser target validation, but not browser tests. The API package validates its contract, checks generated-type drift and type-checks its client; generate types explicitly after contract changes with `pnpm --filter @ods-reference/api generate:types`. The mock API package builds its TypeScript handlers and tests `GET /programs` with MSW. All three apps provide development, lint/type-check, unit-test and production-build commands. For focused checks, use `pnpm --filter @ods-reference/react lint`, `pnpm --filter @ods-reference/react test:unit` or `pnpm --filter @ods-reference/react build`; substitute `nextjs` or `angular` for `react` to check another app, or `dev` for the command to start its development server.

## Production browser smoke tests

Install the matching browser binaries once with `pnpm --filter @ods-reference/react exec playwright install chromium firefox webkit`. On Linux, Playwright may also need [system dependencies](https://playwright.dev/docs/browsers#install-system-dependencies); installing those can require administrator privileges and is not part of the workspace install.

Run `pnpm test:e2e` to test all three apps sequentially, or run one app with `pnpm --filter @ods-reference/react test:e2e`, substituting `nextjs` or `angular` for the other apps. Each app owns its tests, runner and configuration in its `e2e/` directory. Its command builds the app at root and its `/examples/<app>/` subpath and runs Chromium, Firefox and WebKit smoke tests against each production artifact. The tests verify the browser worker's URL and scope, mocked program responses, diagnostics, localization, filtering, sorting and Refresh; Next.js also checks static hydration. They use fresh browser contexts and a local static preview, not a deployed site.

The tests use loopback ports 4181, 4182 and 4183 for React, Next.js and Angular respectively and fail if the port is occupied; set `ODS_E2E_PORT` to another port for an individual run. Do not run these commands concurrently in one checkout: builds share API and mock outputs. Each run replaces the selected app's build outputs, copied assets and mock build; Next.js also replaces `.next`. The API build checks tracked types for drift without regenerating them. The final app artifact uses the subpath. Results are printed to the console; failure traces and HTML reports are stored under the selected app's ignored `e2e/test-results/` and `e2e/playwright-report/` directories, separated by profile. Subsequent runs can replace their own reports.

These smoke tests do not check slashless redirects, worker-startup failure or deployed hosting. The existing app/service boundary checker scans app source, not the browser suites.

Each app also has its own visual test commands for the Dev Container. See [browser and visual testing](./docs/testing.md) for the baseline review process and platform limitations.

Root lint also runs `pnpm format:check` for supported authored files and `pnpm lint:styles` for CSS and SCSS. Use `pnpm format` to apply Prettier formatting, `pnpm test:format` to test Angular template formatting and `pnpm test:styles` to exercise the Stylelint configuration. Stylelint accepts kebab-case and BEM class names; it does not validate the relationships between BEM blocks and elements. Generated files, dependencies and the pnpm lockfile are excluded. Inline styles in templates and stylesheet import boundaries are not checked by Stylelint.

`pnpm lint:comment-prefixes` validates and counts ODS workaround and gap comment prefixes in app source; `pnpm test:comment-prefixes` exercises the checker. See the [comment prefix conventions](./CONTRIBUTING.md#ods-comment-prefixes) for the formats and scan scope.

`pnpm release:preview` runs semantic-release in dry-run mode against the remote `main` branch to preview a repository-wide version and release notes from Conventional Commits and existing release tags. To preview another pushed branch, run `pnpm release:preview <branch-name>`. The command uses a temporary clone so semantic-release's fetches cannot update refs in your checkout; unpushed commits and uncommitted changes are not included. It requires remote push permission even for a dry run, but does not publish packages or create releases or tags. `pnpm test:release` tests the preview in a disposable local repository and runs as part of root `pnpm test:unit`. Release outputs, CI automation and package publishing remain undecided.

The mock API exposes `@ods-reference/mock-api/browser` and `@ods-reference/mock-api/testing`. All three apps register the browser worker in development and their ordinary production builds, and use shared Node handlers in their tests. The experimental `pnpm lint:boundaries` command uses `eslint-plugin-boundaries` to check app and service source imports; `pnpm test:boundaries` exercises representative cases. The prototype covers app-to-app, app-to-mock, service-to-app, service framework/ODS, and API type-only boundaries, including TypeScript path aliases, with narrow exceptions for the apps' mock bootstraps, tests and diagnostic pages' API client imports. It does not check dependency ownership in package manifests or enforce that API imports use declared public exports; those still require separate checks if this approach is retained.

## GitHub Pages deployment

The manual `Deploy reference apps to GitHub Pages` workflow builds all three apps and publishes a landing page with links to `examples/react/`, `examples/nextjs/` and `examples/angular/` beneath the configured Pages site URL. It uses the actual Pages base path reported by GitHub to build each app and give its mock worker a separate scope. No deployment runs automatically.

To use it, an administrator must configure the repository's Pages source as **GitHub Actions** and allow the workflow and its pinned actions. The workflow must exist on the default branch before it can be run manually. A user with repository write access can then select **Actions > Deploy reference apps to GitHub Pages > Run workflow**, choose a branch and run it. The `github-pages` environment may require additional approval or restrict branches. Check the deployment URL in the workflow run and open the landing page and each linked app; confirm three programs render, Refresh works and each browser service worker is scoped to its app path.

This workflow publishes public static files and client-side mock data, not a private API. It runs the reusable lint, unit, E2E and VRT jobs alongside the build; deployment requires both to succeed on the selected revision. See [browser and visual testing](./docs/testing.md) for CI reports and the ARM64 baseline limitation. The updated workflow's hosted execution and resulting deployment have not been verified. Use the trailing-slash links; a static Pages artifact does not include the local preview's redirect middleware. Service workers require HTTPS or localhost and can persist; use separate origins or non-overlapping paths.

## Combined static demos

Run `pnpm demo` (or `npm run demo`) from the workspace root to build the React, Next.js and Angular production apps and serve them together at [React](http://127.0.0.1:4175/examples/react/), [Next.js](http://127.0.0.1:4175/examples/nextjs/) and [Angular](http://127.0.0.1:4175/examples/angular/). Stop the preview with Ctrl+C. The command requires port 4175 to be available, replaces each app's existing build output and reuses Next.js's `.next` build directory. It serves temporary copies, so rebuilding an app separately does not change an already running preview.

The same paths are available at `http://localhost:4175/`. The preview listens on IPv4 and, when available, IPv6 loopback only. Browsers treat `localhost` and `127.0.0.1` as different origins, so their MSW registrations are separate.

The combined preview redirects `/examples/react`, `/examples/nextjs` and `/examples/angular` to their trailing-slash directory URLs, preserving the query and fragment. The server is for local preview, not production hosting. MSW registrations persist in the browser, so use separate origins or non-overlapping paths for real deployments. `pnpm test:demo` checks the combined preview; it also runs as part of root `pnpm test:unit`.

## React static build

Run `pnpm --filter @ods-reference/react build` to create a static React production build with the shared browser mock handlers in `apps/react/dist/`. For a subpath, build with `pnpm --filter @ods-reference/react build --base=/examples/react` and publish the contents of `dist/` at `/examples/react/`. Vite also accepts a trailing slash in the base. To check that build locally, run `pnpm --filter @ods-reference/react exec vite preview --base=/examples/react --host 127.0.0.1 --port 4173 --strictPort` and open `http://127.0.0.1:4173/examples/react`. The React preview redirects the slashless base URL to the directory URL, preserving the query and fragment. This replaces the former `build:demo` command and uses Vite's normal production mode rather than `demo` mode.

The build starts MSW before rendering and requests programs beneath the same base path. Service workers require HTTPS or localhost; the mock handlers and data are public client-side assets, not a backend. Use non-overlapping paths or separate origins for different apps: browsers can retain a service-worker registration after the files at that location are replaced.

The local preview redirects are not included in the static build. A production host must redirect the slashless mount URL to its trailing-slash directory URL so the page is inside its worker's scope. An existing public GitHub Pages [nested directory](https://mdn.github.io/dom-examples/web-storage) was observed to redirect with its query string preserved, but this repository's eventual GitHub Pages deployment has not been configured or verified. Check its actual mount, redirect and worker scope before relying on it.

The build adjusts font paths embedded in ODS 9.2.2 shadow styles for the configured base. The current React proof's button and fonts have been checked at root and a subpath; other ODS components and hosting configurations have not been comprehensively verified.

## Next.js static build

Run `pnpm --filter @ods-reference/nextjs build` to create a static production export with browser MSW in `apps/nextjs/dist/`. For a subpath, run `pnpm --filter @ods-reference/nextjs build --base=/examples/nextjs` and publish the contents of `dist/` at `/examples/nextjs/`. The build base must start with `/` and use URL-safe path segments; a trailing slash is also accepted. This replaces `build:demo` and changes the normal build from Turbopack server output to a webpack static export, not a `next start` server. Each build replaces the previous export and reuses Next.js's `.next` build directory.

To check the subpath build locally, run `pnpm --filter @ods-reference/nextjs exec vite preview --config preview.config.mjs --base=/examples/nextjs/ --outDir dist --host 127.0.0.1 --port 4174 --strictPort` and open `http://127.0.0.1:4174/examples/nextjs`. The preview base must match the path used when building; the explicit Next.js preview configuration redirects the slashless base URL to the directory URL while preserving the query and fragment. The build has the same hosting redirect, HTTPS-or-localhost, public-data and persistent-worker constraints as the React build above.

The build uses webpack to adjust ODS 9.2.2 theme and shadow-style asset paths. The current proof's button and fonts have been checked at root and a subpath; other ODS components and hosting configurations have not been comprehensively verified.

## Angular static build

Run `pnpm --filter @ods-reference/angular build` to create a static production build with browser MSW in `apps/angular/dist/angular-proof/browser/`. For a subpath, run `pnpm --filter @ods-reference/angular build --base-href=/examples/angular` and publish the contents of `browser/` at `/examples/angular/`. The base href must start with `/` and use URL-safe path segments; a trailing slash is also accepted. This replaces `build:demo`; each build replaces the previous output. The supported build wrapper accepts only the optional `--base-href` argument, not arbitrary Angular CLI flags. Run this wrapper rather than `ng build` directly when creating a deployable artifact, because the wrapper also rebases ODS assets.

To check the subpath build locally, run `pnpm --filter @ods-reference/nextjs exec vite preview --config ../angular/preview.config.mjs --base=/examples/angular/ --outDir ../angular/dist/angular-proof/browser --host 127.0.0.1 --port 4176 --strictPort` and open `http://127.0.0.1:4176/examples/angular`. The preview base must match the path used when building; the explicit Angular preview configuration redirects the slashless base URL to the directory URL while preserving the query and fragment. The build has the same hosting redirect, HTTPS-or-localhost, public-data and persistent-worker constraints as the React build above.

The build adjusts ODS 9.2.2 theme and shadow-style font paths in the generated files. The current proof's button and fonts have been checked at root and a subpath; other ODS components and hosting configurations have not been comprehensively verified.

## Documentation

- Start with the [developer's guide](./docs/developers-guide.md) for the architecture, setup and common commands.
- Visit our [Component Developer Documentation](https://designsystem.ontario.ca/developer-docs/) for more information about the npm packages and each available component.
- Visit our [Ontario Design System Guidance](https://designsystem.ontario.ca/) for more information about the Ontario Design System and its best practices.

See the [implementation log](./docs/implementation-log.md) for foundation decisions and validation.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for how to propose changes. Feedback about the Ontario Design System itself should be filed with the Design System team in Jira rather than as a GitHub issue.

## Licence

This project is licensed under the [Apache License 2.0](./LICENSE).
