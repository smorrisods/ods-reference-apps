# Implementation Log

## Step 1: Workspace foundations

**Scope and changes:** Establish a private pnpm workspace with placeholders for the React, Next.js and Angular apps, the independently owned API contract, and the mock API. Reserve `examples/playwright/` without making it a package. Provide placeholder lint, unit test and build interfaces for all five packages.

**Decisions:** Use Node `24.22.3` from `.nvmrc`, pnpm `11.25.0`, and Node 24 and pnpm 11 engine ranges. The API contract is not a running server. App integrations, API implementation, mock delivery and test runners are deferred.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0` selected for the commands, `pnpm install --frozen-lockfile` succeeded in the checkout and in a fresh temporary copy, leaving the lockfile unchanged. In the temporary copy, a manifest dependency absent from the lockfile produced `ERR_PNPM_OUTDATED_LOCKFILE` as expected. `pnpm list -r --depth -1 --json` identified exactly the five intended private packages and the private workspace root. `pnpm lint`, `pnpm test:unit` and `pnpm build` invoked all five placeholders; the three corresponding `pnpm --filter @ods-reference/react` commands invoked the React placeholders.

The first root command attempt used Corepack for the outer command while a different pnpm version remained on `PATH`, so the nested command failed with `ERR_PNPM_BAD_PM_VERSION`. Selecting pnpm `11.25.0` on the command-local `PATH` resolved the mismatch; no default version or startup configuration was changed.

**Limitations at completion:** At the initial workspace-foundation stage, all package check and build commands were placeholders; no apps, API contract, mock implementation or development servers existed yet.

**Deferred deployment consideration:** After the basic example proves the foundations, consider publishing the three static apps together on GitHub Pages with an explicitly enabled browser MSW worker and shared mock handlers. Each app would need its own deployment base path and worker URL; Next.js would require a static export, and client-side routes would need a strategy for direct navigation. No separate mock API server is required.

## Step 2: API contract and shared MSW handlers

**Scope and changes:** Define `GET /programs` in `services/api/openapi.yaml`, generate its TypeScript types, and add a contract type-check. Implement shared, contract-typed MSW handlers in `services/mock-api`, with a configurable browser worker starter, a Node test-server helper, and a request test for the sample response. Update the package guidance to distinguish the implemented API/mock packages from the still-placeholder apps.

**Decisions:** OpenAPI is the source of truth; `Program` has required `id`, `name` and `description` fields, and the response wraps the list in `programs`. Apps may consume shared mock handlers only through dev/test dependencies for the forthcoming proof. The app-to-mock source boundary is not changed in this step. Pin TypeScript `5.9.3` in the API package to satisfy `openapi-typescript`'s TypeScript 5 peer range; the workspace root and mock package retain TypeScript `6.0.3`.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm lint`, `fnm exec --using 24.22.3 -- pnpm test:unit` and `fnm exec --using 24.22.3 -- pnpm build` passed. The root lint scan checked seven app/service source files; API contract type-checking passed; the MSW request test passed 1/1; app checks remain placeholders. `fnm exec --using 24.22.3 -- pnpm install --frozen-lockfile` succeeded, and `fnm exec --using 24.22.3 -- pnpm peers check` reported no peer dependency issues.

**Limitations:** The API package is still a contract, not a server. No app registers the browser worker or consumes the API yet, and no UI flow or manual browser check has been implemented. The three framework apps and their tests remain future increments; `examples/playwright/` remains reserved.

## Step 3: React/Vite proof app

**Scope and changes:** Implement the first app vertical slice in `apps/react`: a Vite/React page that fetches and lists contract-typed programmes, renders an Ontario Design System button, shows loading and request-error states, starts the shared MSW browser worker only in development, and tests successful and failed API responses with the shared Node test server. Add Vite and TypeScript configuration, copy the installed ODS runtime assets into the ignored `apps/react/public/assets/` directory, update the React mock-import boundary exceptions and ignore the generated service worker in the authored-source scan, and update the app guidance.

**Decisions:** Keep `@ods-reference/nextjs` and `@ods-reference/angular` as placeholders. Resolve the mock helper to the workspace package's built declaration files as well as package specifiers so the narrow exceptions work before and after the mock package is built. Export MSW handler helpers from the shared testing entry point so React tests use the same MSW dependency instance as the mock server. Use the `BASE_URL` for the worker and programme request. The installed React wrapper does not actually export the `setAssetPath` function mentioned in its README; the current proof serves the copied ODS assets from `/assets`, and deployment under a non-root base path remains unverified and deferred.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm lint`, `fnm exec --using 24.22.3 -- pnpm test:unit`, `fnm exec --using 24.22.3 -- pnpm build`, and `fnm exec --using 24.22.3 -- pnpm test:boundaries` passed. The root lint scan checked 14 authored app/service source files; all six boundary cases passed; the API contract type-check and mock API request test passed; both React component tests passed. `fnm exec --using 24.22.3 -- pnpm install --frozen-lockfile` succeeded, and `fnm exec --using 24.22.3 -- pnpm peers check` found no issues. A browser smoke check confirmed the MSW-backed sample programme renders and the layout has no horizontal overflow at the available narrow viewport. The production assets were checked to confirm they exclude browser MSW code. The production build reports one ODS accordion chunk above Vite's 500 kB advisory threshold; this did not fail the build.

**Limitations:** This proves only the React/Vite integration; Next.js and Angular remain placeholders, and there is no shared production API server. ODS asset loading for a non-root deployment path is not yet verified. The API-public-export and package-manifest ownership guardrails remain deferred until concrete use cases exist.

## Step 4: Next.js proof app

**Scope and changes:** Add a Next.js App Router proof of the same read-only programme list, with an ODS button, loading and error states, the shared browser MSW worker in development, and shared Node MSW handlers in component tests. Add focused worker-start tests, the matching narrow boundary exceptions, generated worker exclusion from the source scan, and app-specific ODS asset copying.

**Decisions:** Use the App Router as selected for this increment. The interactive list fetches from the browser; it is not a server-side API integration. Load the development bootstrap as a browser-only component because MSW's browser entry point cannot resolve in Next.js's server component graph. Cache worker startup so React development Strict Mode cannot start it twice, and allow retry after a startup failure. Bypass the same-host Next.js HMR WebSocket and common HTTP assets without suppressing warnings for other unhandled traffic. Keep the generated `next-env.d.ts`, TypeScript build info and copied ODS assets out of version control; `next typegen` generates route types before linting.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm install --frozen-lockfile`, `fnm exec --using 24.22.3 -- pnpm peers check`, `fnm exec --using 24.22.3 -- pnpm test:boundaries`, `fnm exec --using 24.22.3 -- pnpm lint`, `fnm exec --using 24.22.3 -- pnpm test:unit` and `fnm exec --using 24.22.3 -- pnpm build` passed before the HMR warning fix. Afterwards, `fnm exec --using 24.22.3 -- pnpm --filter @ods-reference/nextjs lint`, `fnm exec --using 24.22.3 -- pnpm --filter @ods-reference/nextjs test:unit`, `fnm exec --using 24.22.3 -- pnpm --filter @ods-reference/nextjs build` and `fnm exec --using 24.22.3 -- pnpm test:boundaries` passed, including five Next.js tests. A development browser check rendered all three mock programmes, verified the worker registration and ODS button, refreshed the list, and found no horizontal overflow in the available narrow viewport. A follow-up browser check confirmed an HMR WebSocket produced no MSW warning while an unhandled API request still did. A separate production browser check registered no worker and displayed the expected API error without a server; production client chunks excluded the MSW runtime. The existing React build still reports its non-failing ODS chunk-size advisory.

**Limitations:** The API package is not a running server, so production needs an API at `/programs`. Static export and non-root deployment paths, including ODS assets and worker URLs, remain deferred; the Next.js proof currently assumes root paths. Angular remains a placeholder.

## Step 5: Angular proof app

**Scope and changes:** Add a standalone Angular browser app with the same read-only programme list, an ODS button, loading and error states, the shared development browser worker, and component tests using the shared Node mock handlers. Configure Angular CLI to copy ODS assets, exclude the mock bootstrap from production builds, and add narrow mock-import boundary exceptions and generated-worker exclusion.

**Decisions:** Use Angular 22.1 after Angular 22.3 introduced optional WASM peer incompatibilities; the Angular build tool uses Vitest 4 and the app accesses MSW through the shared mock package. Explicitly allow the `@parcel/watcher`, `esbuild`, `lmdb` and `msgpackr-extract` dependency install scripts as approved. Declare `@ongov/ontario-design-system-global-styles` directly at `9.2.2` so the Angular theme resolves the intended dependency rather than an unrelated package outside the workspace.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm install --frozen-lockfile`, `fnm exec --using 24.22.3 -- pnpm peers check`, `fnm exec --using 24.22.3 -- pnpm test:boundaries`, `fnm exec --using 24.22.3 -- pnpm lint`, `fnm exec --using 24.22.3 -- pnpm test:unit` and `fnm exec --using 24.22.3 -- pnpm build` passed. The six boundary cases passed, as did two Angular, two React, five Next.js and one mock API test. A fresh workspace copy installed with the frozen lockfile and built Angular successfully, resolving global styles `9.2.2` within that copy. The development browser displayed all three mock programmes, registered the worker, hydrated the ODS button, refreshed the list and had no horizontal overflow at a 285px viewport. A production browser check registered no worker and displayed the expected API error without a server; the final production application JavaScript contained no MSW runtime markers, although the static worker file is copied. Angular emits a non-failing ODS `ontario-form-group` Sass deprecation warning; React retains its non-failing ODS chunk-size advisory.

**Limitations:** The API is a contract rather than a running server, so production needs an API at `/programs`. Non-root deployment, including ODS assets and worker paths, remains unverified. The API-public-export and package-manifest ownership guardrails remain deferred until concrete use cases exist.

## Commit-message guardrails

**Scope and decisions:** Add a Husky `commit-msg` hook and the unmodified `@commitlint/config-conventional` preset, matching the Ontario Design System's commit-message guard. Install the hook through the root `prepare` script. As selected for this increment, the automated preset allows a missing body; the existing repository convention still requires one. The hook does not enforce every documented writing guideline.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm install --frozen-lockfile`, `fnm exec --using 24.22.3 -- pnpm peers check`, `fnm exec --using 24.22.3 -- pnpm test:commitlint`, `fnm exec --using 24.22.3 -- pnpm lint`, `fnm exec --using 24.22.3 -- pnpm test:unit` and `fnm exec --using 24.22.3 -- pnpm build` passed. The configuration tests cover valid messages with and without a body, invalid types and subject casing, and the 100-character header and body-line boundaries. The installed hook accepted a valid message and rejected an invalid type without creating a commit. Angular's ODS Sass deprecation warning and React's ODS chunk-size advisory remain non-failing.

**Limitations:** Local hooks can be bypassed and CI commit-message enforcement has not been configured. The preset does not enforce the required body, imperative wording or other repository-specific prose guidance.

## Development container

**Scope and decisions:** Add an optional ODS-inspired development container using the Node feature, versions from `.nvmrc` and `packageManager`, a frozen install and the three app ports. Use separate, non-copying named volumes for the root and five package dependency directories and the pnpm store, so existing host dependencies are not copied into or replaced by Linux dependencies. Playwright browsers and Docker-in-Docker remain out of scope.

**Validation:** On macOS with Rancher Desktop, `fnm exec --using 24.22.3 -- npx --yes @devcontainers/cli up --workspace-folder /Users/andrewpeart/workspaces/ods-reference-apps` created the Linux ARM64 container and completed its frozen install using Node `v24.22.3` and pnpm `11.25.0`. All seven dependency and store paths were verified as volume mounts; a host React lint still passed afterwards. In a separate container-local copy of the committed workspace, `pnpm install --frozen-lockfile`, `pnpm peers check`, `pnpm test:boundaries`, `pnpm test:commitlint`, `pnpm lint`, `pnpm test:unit` and `pnpm build` passed. Each app's development server responded on its configured port inside the container.

**Limitations:** VS Code port forwarding and other host operating systems or architectures were not exercised. Generated outputs other than dependencies and the pnpm store remain shared with the host workspace. The existing Angular ODS Sass deprecation and React chunk-size warnings remain non-failing.

## Formatting and stylesheet guardrails

**Scope and decisions:** Add Prettier using the existing ODS-aligned configuration and standard Stylelint rules for authored CSS and SCSS. Use Prettier's Angular parser for Angular HTML templates so control-flow blocks retain their indentation. Root `pnpm lint` runs both checks; `pnpm format` applies formatting. Exclude generated workers, generated API types, the pnpm and devcontainer lockfiles, dependencies and generated output. Format the existing authored files identified by the new check.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm install --frozen-lockfile`, `fnm exec --using 24.22.3 -- pnpm peers check`, `fnm exec --using 24.22.3 -- pnpm test:format`, `fnm exec --using 24.22.3 -- pnpm test:styles`, `fnm exec --using 24.22.3 -- pnpm lint`, `fnm exec --using 24.22.3 -- pnpm test:boundaries`, `fnm exec --using 24.22.3 -- pnpm test:unit` and `fnm exec --using 24.22.3 -- pnpm build` passed. The formatter test checks Angular control-flow indentation; the Stylelint tests exercise valid CSS and SCSS and check the expected diagnostics for an unknown CSS property and an unknown SCSS at-rule. The existing Angular ODS Sass deprecation and React chunk-size warnings remain non-failing.

**Limitations:** Prettier checks supported file types, not shell scripts. Stylelint does not inspect inline styles in templates, enforce BEM naming, or check stylesheet import boundaries. These checks do not add a formatting hook or CI workflow.

## BEM-compatible class names

**Scope and decisions:** Replace the standard Stylelint class-name pattern for CSS and SCSS with one that accepts kebab-case blocks and BEM elements and modifiers. It rejects uppercase and malformed names while retaining the other standard stylesheet rules.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm test:styles`, `fnm exec --using 24.22.3 -- pnpm format:check` and `fnm exec --using 24.22.3 -- pnpm lint` passed. The stylesheet tests verify accepted block, element and modifier forms and rejected malformed names in both CSS and SCSS.

**Limitations:** The naming pattern checks class-name syntax, not whether an element belongs to its block or whether dynamically composed SCSS selectors produce valid BEM names. Template inline styles and stylesheet import boundaries remain outside these checks.

## ODS friction tags

**Scope and decisions:** Document and check `ODS-WORKAROUND(DS-1234): reason` and `ODS-GAP: reason`, with an optional `DS-` key on gap tags. Add `pnpm lint:tags` to root lint and report occurrences per app, including malformed tags. Parse source comments rather than matching documentation or string contents; exclude the test, fixture, generated and asset paths described in `CONTRIBUTING.md`. Jira issues are not queried.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm install --frozen-lockfile`, `fnm exec --using 24.22.3 -- pnpm peers check`, `fnm exec --using 24.22.3 -- pnpm test:tags`, `fnm exec --using 24.22.3 -- pnpm test:styles`, `fnm exec --using 24.22.3 -- pnpm test:format`, `fnm exec --using 24.22.3 -- pnpm test:boundaries`, `fnm exec --using 24.22.3 -- pnpm lint`, `fnm exec --using 24.22.3 -- pnpm test:unit` and `fnm exec --using 24.22.3 -- pnpm build` passed. The tag tests cover syntax and reasons, comment parsing, excluded paths, diagnostics, counts and failures. The current scan reports zero workarounds and gaps in each app. The existing Angular ODS Sass deprecation and React chunk-size warnings remain non-failing.

**Limitations:** HTML scanning checks HTML comments, not embedded scripts or styles; comments inside template strings are not scanned. The checker only scans the three app source trees and their root HTML entry points. CI job summaries remain deferred.

## React static MSW demo

**Scope and decisions:** Add an explicit React `build:demo` that bundles the shared browser mock handlers and waits for the worker before rendering. Keep the existing development and ordinary production build modes separate, show a startup error if worker registration fails, and use the Vite base path for the worker and programme requests. For demo builds only, rewrite ODS 9.2.2 shadow-style font URLs to the app base's copied assets. Static demo modes for Next.js and Angular remain pending.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `pnpm --filter @ods-reference/react lint`, `pnpm --filter @ods-reference/react test:unit` (nine tests), `pnpm test:boundaries`, `pnpm lint:boundaries` and `pnpm format:check` passed. Demo builds at `/` and `/examples/react/` and an ordinary production build succeeded; demo application JavaScript includes MSW and production application JavaScript does not. Local static-server browser checks at both demo paths displayed all three mock programmes, registered the worker at the matching scope, hydrated the ODS button, loaded the used fonts without errors, and retained the list after reload; the non-root button also refreshed the programme request. An isolated ordinary production browser check registered no worker and displayed the expected API error without a server. The documented non-root build and Vite preview commands served the page and worker successfully.

**Limitations:** Service workers require HTTPS or localhost and registrations persist across deployments, so demos and real builds should use separate origins or non-overlapping paths. The ordinary production output still contains the copied static worker file. The font workaround is tied to ODS 9.2.2's embedded URL pattern; only the current proof's button and used fonts were browser-checked, not every ODS component or hosting configuration. The existing React ODS chunk-size advisory remains non-failing.

## Next.js static MSW demo

**Scope and decisions:** Add an opt-in static export using `build:demo`, with an optional build-time base path, the shared browser worker and programme requests under that path, and the existing worker-start loading and error states. The demo uses webpack to rebase ODS 9.2.2 theme and shadow-style asset paths; its server compilation substitutes an explicitly browser-only mock entry that throws if called. Ordinary production retains its existing Turbopack build and does not bundle the mock runtime.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `pnpm --filter @ods-reference/nextjs lint`, `pnpm --filter @ods-reference/nextjs test:unit` (12 tests), `pnpm test:boundaries` and `pnpm lint:boundaries` passed. Demo builds at `/` and `/examples/nextjs` succeeded; a trailing-slash build base was rejected explicitly. Local static-server browser checks at both paths displayed all three mock programmes, registered the worker under the matching scope, hydrated the ODS button and loaded the used fonts without errors. The non-root demo also refreshed the programme request and survived a page reload. The documented Vite preview command served the non-root demo successfully. A development browser check displayed the programmes and registered the worker; an isolated ordinary production build and browser check contained no MSW application runtime or worker registration and showed the expected API error without a server.

**Limitations:** Demo and production deployments need separate origins or non-overlapping paths because service-worker registrations persist; mock data is public and the worker requires HTTPS or localhost. Each demo build replaces `dist` and reuses `.next`, so rebuild ordinary production before using `next start`. The ODS asset workaround depends on 9.2.2's emitted paths; only the current proof's button and used fonts were browser-checked, not every ODS component or hosting configuration. Angular's static demo remains pending.

## Combined static demo preview

**Scope and decisions:** Add `pnpm demo` and `npm run demo` to build the React and Next.js demos at their respective subpaths and serve temporary copies together on `127.0.0.1:4175`. Use the Next.js package's existing Vite dependency for the local preview, fail rather than choosing a different port, and remove the temporary copies when the preview stops. Add preview tests to root `pnpm test:unit`; Angular is not included until its static demo is available.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `pnpm format:check`, `pnpm lint:boundaries` and root `pnpm test:unit` passed, including three preview tests for separate paths and workers, an occupied port and a missing export. `npm run demo` built both apps and served both pages and workers successfully. Browser checks showed three programmes per app, separate service-worker controllers, hydrated buttons, no font errors and working refresh actions. Sending SIGINT stopped the server and removed its temporary snapshot.

**Limitations:** The command replaces existing app demo outputs and reuses Next.js's `.next` directory; rebuild ordinary Next.js production before running `next start`. The preview is a snapshot, not a watch server or a production server, and an uncatchable process termination may leave temporary files. Browser service-worker registrations persist after the preview stops. Angular's static demo is still pending.

## Angular static MSW demo

**Scope and decisions:** Add an opt-in Angular `build:demo` with a validated root or subpath base href, the existing shared worker before application bootstrap, and ODS 9.2.2 theme and shadow-style font paths adjusted in the generated demo output. Add Angular to `pnpm demo` under `/examples/angular/`, retaining separate worker scopes. Ordinary Angular builds continue to replace the worker setup with the production no-op.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, root `pnpm lint`, `pnpm test:unit` and `pnpm test:boundaries` passed, including eight Angular tests and five demo tests. Angular demo builds at `/` and `/examples/angular/` and an ordinary production build succeeded. Headless Chrome checks of both demo paths rendered all three programmes, started the worker at the matching scope, hydrated the ODS button and loaded the used fonts; the subpath refresh and page reload also worked. The development app retained its worker, while the ordinary production JavaScript contained no MSW runtime and an isolated browser showed the expected API error without registering a worker. `pnpm demo` built and served all three apps together; each rendered three programmes, used its own scoped worker, loaded the used fonts and refreshed successfully. The documented standalone Angular preview served the page, worker and fonts.

**Limitations:** Angular demo and ordinary builds replace the same output directory, so rebuild the desired artifact before publishing. The ODS path rewrite depends on the 9.2.2 generated output and has only been browser-checked for the current proof's button and used fonts, not every ODS component or hosting configuration. The browser also requested a missing root `/favicon.ico`, producing a non-fatal 404. Service-worker and local-preview constraints described above still apply. The existing Angular ODS Sass deprecation warning and React chunk-size advisory remain non-failing.

## Experimental boundary-plugin replacement

**Purpose:** Evaluate whether `eslint-plugin-boundaries` can replace the custom source-import boundary resolver from the planned second foundation step. The previous custom implementation remains in the stash and was not restored or modified.

**Prototype:** Add a plugin configuration that classifies app and service folders and applies import policies, plus focused fixtures for app-to-app paths, TypeScript aliases, service framework imports, and API type-only imports. The plugin also detects direct workspace package specifiers. `pnpm lint` runs the prototype source scan before the five package lint placeholders, and `pnpm test:boundaries` runs its five focused cases.

**Findings:** The plugin enforces the broad source ownership and framework rules with much less custom resolver code. The tests also confirm a gap: a type-only tsconfig alias can still reach an API internal file, because the plugin does not establish that the import is a declared public API export. Dependency ownership in `package.json` files is also outside this source-import prototype. A retained solution would need separate checks for those two policies.

**Deferred follow-up:** Revisit API public-export enforcement and package-manifest dependency ownership after real app/API code and dependency use cases exist. Use those concrete imports, exports and manifests to define the required policy and tests before choosing or implementing additional checks; do not build speculative guardrails against the current placeholders.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm test:boundaries` passed all five cases, including the two known API export-policy gaps. `fnm exec --using 24.22.3 -- pnpm lint` runs the plugin source scan, reports no app/service source files in the real packages, and successfully invokes all five placeholder lint scripts. This is an evaluation prototype, not an approved replacement design.

## Semantic-release preview

**Scope and decisions:** Configure semantic-release to analyse Conventional Commits and generate repository-wide release notes in dry-run mode only. Run the preview in a temporary clone to protect local refs from semantic-release's fetches. Preview remote `main` by default, with an optional remote branch argument. GitHub releases, tags, npm publishing and CI automation remain deferred.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `pnpm install --frozen-lockfile`, `pnpm peers check`, `pnpm lint`, `pnpm test:unit` and `pnpm test:release` passed. The release test used a disposable local repository to preview both `main` and a feature branch, verify version `1.0.0` and release notes, and confirm the checkout and remote refs stayed unchanged. A real feature-branch preview failed with `EGITNOPERMISSION`: the active GitHub account has read but not push access, which semantic-release requires even in dry-run mode. No tags or releases were created.

**Limitations:** A successful preview against GitHub requires an account with push access. The preview only analyses commits pushed to the selected remote branch; it does not include local changes. No actual release workflow or package publishing is configured.

## Localhost demo preview

**Scope and decisions:** Serve the combined demo on IPv4 and IPv6 loopback when available, so both `127.0.0.1` and `localhost` can reach the same preview without exposing it on network interfaces. Fail if either supported loopback address already has a listener on the selected port.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `pnpm test:demo` passed, including localhost, IPv4, IPv6 and occupied-port cases. The IPv6-only cases skip when IPv6 loopback is unavailable.

**Limitations:** Browsers treat `localhost` and `127.0.0.1` as separate origins with separate service-worker registrations. An already running preview must be restarted to use the new listeners.
