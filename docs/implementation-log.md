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

## Experimental boundary-plugin replacement

**Purpose:** Evaluate whether `eslint-plugin-boundaries` can replace the custom source-import boundary resolver from the planned second foundation step. The previous custom implementation remains in the stash and was not restored or modified.

**Prototype:** Add a plugin configuration that classifies app and service folders and applies import policies, plus focused fixtures for app-to-app paths, TypeScript aliases, service framework imports, and API type-only imports. The plugin also detects direct workspace package specifiers. `pnpm lint` runs the prototype source scan before the five package lint placeholders, and `pnpm test:boundaries` runs its five focused cases.

**Findings:** The plugin enforces the broad source ownership and framework rules with much less custom resolver code. The tests also confirm a gap: a type-only tsconfig alias can still reach an API internal file, because the plugin does not establish that the import is a declared public API export. Dependency ownership in `package.json` files is also outside this source-import prototype. A retained solution would need separate checks for those two policies.

**Deferred follow-up:** Revisit API public-export enforcement and package-manifest dependency ownership after real app/API code and dependency use cases exist. Use those concrete imports, exports and manifests to define the required policy and tests before choosing or implementing additional checks; do not build speculative guardrails against the current placeholders.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0`, `fnm exec --using 24.22.3 -- pnpm test:boundaries` passed all five cases, including the two known API export-policy gaps. `fnm exec --using 24.22.3 -- pnpm lint` runs the plugin source scan, reports no app/service source files in the real packages, and successfully invokes all five placeholder lint scripts. This is an evaluation prototype, not an approved replacement design.
