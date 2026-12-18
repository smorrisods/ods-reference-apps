# Repository Guidelines

## Project Structure & Module Organization

This repository is a monorepo for the Ontario Design System reference apps: one small, fictional community centre service (the Trillium Community Centre) built in React, Next.js and Angular.

- `apps/`: the framework implementations (React, Next.js and Angular).
- `services/`: the independently owned OpenAPI contract and shared MSW mock API.
- `content/`: provisional framework-independent shared content; see `content/README.md` for validation and limitations.
- `examples/playwright/`: a reserved directory, not a package or test runner.
- `tooling/`: shared tooling and configuration.
- `docs/`: repository documentation.

The five private workspace packages are `@ods-reference/react` in `apps/react`, `@ods-reference/nextjs` in `apps/nextjs`, `@ods-reference/angular` in `apps/angular`, `@ods-reference/api` in `services/api`, and `@ods-reference/mock-api` in `services/mock-api`. The three apps are framework-specific proof apps. The API package defines an OpenAPI contract and typed client; it is not a running server. The mock API package provides shared MSW handlers and browser/Node entry points with examples for all contract operations. See `services/api/README.md` for contract and client commands and limitations.

## Build, Test, and Development Commands

Use Node `24.22.3` from `.nvmrc` and pnpm `11.25.0` from the root `packageManager` field; supported engine ranges are Node 24 and pnpm 11. Verify `node --version` and `pnpm --version` before running commands, including that the pnpm executable on `PATH` is version `11.25.0` for nested scripts. Install with `pnpm install --frozen-lockfile`.

The development container uses a pinned Playwright image, checks those version pins and isolates its dependency directories from the host; it is the primary visual test environment for all three apps. See `.devcontainer/README.md` for setup and limitations.

Run `pnpm lint`, `pnpm test:unit` and `pnpm build` at the root to invoke the corresponding command in the five app and service packages. App unit commands also check their browser target configuration. The API package validates its contract, checks generated-type drift and type-checks its client; run `pnpm --filter @ods-reference/api generate:types` explicitly after contract changes. The mock API package builds and tests its MSW handlers; each app provides `dev`, `lint`, `test:unit` and `build` commands. Run focused checks with `pnpm --filter @ods-reference/react lint`, `pnpm --filter @ods-reference/react test:unit` or `pnpm --filter @ods-reference/react build`; substitute `nextjs` or `angular` for `react` to check another app, or `dev` for the command to start its development server.

Install the browsers with `pnpm --filter @ods-reference/react exec playwright install chromium firefox webkit`, then run `pnpm test:e2e` or `pnpm --filter @ods-reference/react test:e2e` (substitute `nextjs` or `angular`). Each app owns its browser tests and builds at root and a subpath to check browser MSW and Refresh in Chromium, Firefox and WebKit. The commands replace ignored build outputs, check API types for drift and use ports 4181–4183; do not run them concurrently in one checkout. Reports and failure traces are ignored. See the [README](./README.md#production-browser-smoke-tests) for prerequisites, side effects and limitations.

Each app provides separate E2E and VRT commands for the Dev Container. Existing baselines were generated on Linux arm64; filenames do not distinguish platforms, so use the same environment for comparison and updates. See [browser and visual testing](./docs/testing.md) for the commands, platform restrictions and baseline review workflow.

Run `pnpm demo` to build the React, Next.js and Angular static production apps and preview them on `127.0.0.1:4175` or `localhost:4175` at `/examples/react/`, `/examples/nextjs/` and `/examples/angular/`. Their slashless URLs redirect to their directory URLs. Ctrl+C stops the preview. The command replaces the apps' build outputs and Next.js's `.next` build; it serves temporary copies and fails if the port is occupied. `pnpm test:demo` checks the preview and runs as part of root `pnpm test:unit`.

The manually dispatched GitHub Pages workflow builds the three apps beneath the configured Pages base path and publishes a landing page. `pnpm test:pages` tests path validation and artifact assembly and runs as part of root `pnpm test:unit`. See the [README](./README.md#github-pages-deployment) for setup, public-data and hosting limitations; the repository's actual deployment remains unverified.

Run `pnpm release:preview` to dry-run a repository-wide semantic-release version and notes for remote `main`; see the [README](./README.md#workspace) for feature-branch previews and remote permission requirements. No package publishing or release automation is configured.

The experimental `pnpm lint:boundaries` command uses `eslint-plugin-boundaries` to check app and service source imports; `pnpm test:boundaries` exercises representative cases. The prototype covers app-to-app, app-to-mock, service-to-app, service framework/ODS, and API type-only boundaries, including TypeScript path aliases, with narrow exceptions for the apps' mock bootstraps, tests and diagnostic pages' API client imports. It does not check dependency ownership in package manifests or enforce that API imports use declared public exports; those still require separate checks if this approach is retained. All three apps register `@ods-reference/mock-api/browser` in development and production builds and use `@ods-reference/mock-api/testing` in Node tests. Pass `--base=/examples/react/` to React's `build`, `--base=/examples/nextjs` to Next.js's `build`, or `--base-href=/examples/angular/` to Angular's `build`. Angular's supported build wrapper accepts only the optional `--base-href`; it rebases ODS assets after the Angular build. Next.js's build is a webpack static export, not a `next start` server. Deployments need separate origins or non-overlapping paths because browser service-worker registrations persist. React and Next.js copy ODS runtime assets into their ignored `public/assets/` directories; Angular copies its ODS assets through the CLI build configuration. All three builds adjust ODS 9.2.2 asset paths; other ODS components and hosting configurations remain unverified. Record foundation scope, decisions, limitations and validation in `docs/implementation-log.md`.

Root lint also runs `pnpm lint:comment-prefixes` to validate and count ODS workaround and gap comments in app source; `pnpm test:comment-prefixes` exercises the checker. The formats and scan scope are documented in `CONTRIBUTING.md`.

Root lint also runs `pnpm lint:content` to validate the shared content source, registered media and local Sveltia configuration; `pnpm test:content` exercises the validators and asset pipeline and runs as part of root unit tests. The mock API validates and compiles this source before building its handlers; each app validates and bundles bilingual page copy and sanitized, base-path-aware shared media before dev, lint, test and build commands. `pnpm content:editor` serves the local-only Sveltia UI at `http://127.0.0.1:4177/admin/index.html`; use a Chromium-based browser's **Work with Local Repository** workflow, add metadata for uploaded images and run `pnpm content:sync-assets` before validating and manually reviewing and committing changes. See `content/README.md` for asset registration and rename handling. The editor server is not part of app outputs, requires CDN access and does not configure remote authentication or publishing. The app locale is shared with API diagnostics and sent with program requests.

Each app content build generates ignored `src/generated/i18n/en.json` and `fr.json` dictionaries. Angular bundles these with `@ngx-translate/core`; React and Next.js use `i18next` and `react-i18next`. All three select images by ID from their generated `src/generated/assets.ts` registry. Update the semantic mapping in `tooling/content/page-copy-module.mjs` when page-copy fields change so no source copy is silently omitted.

Audience IDs are read-only in the editor; their bilingual labels remain editable and programs select audiences through a relationship field. Use the preview-first `pnpm content:edit-collection-ids` command (`rename <collection> <old> <new>`, or `add <collection> <id> <en> <fr>` for audiences and categories) for additions or ID migrations; collections and their references are declared in `tooling/content/collection-ids.mjs`, with all content editors closed. Shared loaders reject pending migration locks/journals; follow `content/README.md` for recovery rather than deleting them. Days, cost types and availability must match OpenAPI. `.github/workflows/content.yml` runs content validation, guardrail tests and controlled mock behaviour tests plus real-content integration checks on pull requests and pushes to `main`.

Run `pnpm api:explorer` to browse the OpenAPI contract and execute browser-mocked requests on `127.0.0.1:4178`; it builds the mock content first. Restart after content edits. `pnpm test:api-explorer` uses Chromium and port 4184. The explorer is local only; donation requests are simulated and must not contain real payment or personal data. See `services/api/README.md` for limitations.

## Coding Style & Naming Conventions

Formatting is enforced with Prettier and `.editorconfig`: tabs for indentation, width `2`, single quotes, semicolons, trailing commas, and `printWidth: 120`. Follow existing patterns in nearby files. Use BEM naming for SCSS classes. Keep changes narrow in scope and update the README or docs when behaviour changes.

Root `pnpm lint` checks formatting and CSS/SCSS rules with `pnpm format:check` and `pnpm lint:styles`. Stylelint accepts kebab-case and BEM class names but does not check relationships between blocks and elements. Run `pnpm format` to apply formatting, `pnpm test:format` to test Angular template formatting, or `pnpm test:styles` to test the Stylelint configuration. Generated files and dependencies are excluded; template inline styles and stylesheet import boundaries are not checked.

- **Spelling:** Use Canadian spelling for anything that does not require American spelling, including UI strings, variables, and comments. Examples: `colour`, `centre`, `behaviour`.
- **Markdown wrapping:** Do not hard-wrap markdown files (repo docs, PR descriptions, and GitHub issues) &mdash; write each paragraph or list item as a single long line and let the renderer soft-wrap it. Code comments and commit message bodies should still be wrapped (keep commit body lines under 100 characters, per below).

## Commit & Pull Request Guidelines

### Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) and every commit has a subject and a body. These rules are the same as the ones in [CONTRIBUTING.md](./CONTRIBUTING.md#commit-messages), which has a worked example.

The Husky `commit-msg` hook uses the ODS conventional commitlint preset. It permits a missing body and does not enforce all repository writing conventions; use `pnpm lint:commit --edit <message-file>` for a manual check and `pnpm test:commitlint` to test the configuration. CI enforcement is not yet configured.

**Subject:**

- Use the format `type(scope): subject`, for example `docs(readme): add setup instructions`.
- Use a lowercase, imperative subject, and keep it under 100 characters.
- Use `test:` for test-only changes, including fixes to the tests themselves. Use `fix:` only when it fixes application code.
- Use `ci:` or `build:` when the main change is to workflows or build behaviour, and `chore:` for housekeeping.

**Body:**

- Explain what changed and why, not how.
- Describe that commit only, not the history of the branch or the project.
- Use markdown where it helps: **bold**, _italics_, `code` and flat bullet lists. Do not use markdown headings. Use **bold labels** if the body needs sections.
- Backtick every code-level reference: function, type and variable names, file and directory paths, package names, config keys and CLI flags. Use quotes instead for plain-English descriptions and user-facing text, since they aren't code.
- Hard-wrap paragraphs at roughly 72 to 100 characters, and never over 100.
- Put a blank line between the subject and the body.

**Shell safety:**

- Do not pass a markdown-heavy body through `git commit -m "..."`, because the shell expands backticks and `$()` inside double quotes.
- Write the message to a file with a single-quoted heredoc and commit with `git commit -F <file>`.
- Check the stored message with `git log -1 --pretty=fuller` and amend straight away if the shell altered it.

### Pull requests

Open PRs against `main`.

- **PR title format:** `DS-1234: Concise subject`. If there is no Jira issue then omit this part and just start the PR title with a capital letter.
- **PR labels:** add labels before requesting review. Every PR must include at least one type label and all affected app/area labels. Add other applicable labels (for example priority).
- **PR description:** complete the pull request template with a summary, motivation, relevant context and checks with their results, or explain what was not run and why.
- **Spelling in PR content:** use Canadian spelling in PR titles, descriptions, comments, docs, and code unless US spelling is required by an external API, third-party contract, or fixed identifier.

See [CONTRIBUTING.md](./CONTRIBUTING.md#pull-requests) for the complete pull request guidance.
