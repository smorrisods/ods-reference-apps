# Implementation Log

## Step 1: Workspace foundations

**Scope and changes:** Establish a private pnpm workspace with placeholders for the React, Next.js and Angular apps, the independently owned API contract, and the mock API. Reserve `examples/playwright/` without making it a package. Provide placeholder lint, unit test and build interfaces for all five packages.

**Decisions:** Use Node `24.22.3` from `.nvmrc`, pnpm `11.25.0`, and Node 24 and pnpm 11 engine ranges. The API contract is not a running server. App integrations, API implementation, mock delivery and test runners are deferred.

**Validation:** With Node `v24.22.3` and pnpm `11.25.0` selected for the commands, `pnpm install --frozen-lockfile` succeeded in the checkout and in a fresh temporary copy, leaving the lockfile unchanged. In the temporary copy, a manifest dependency absent from the lockfile produced `ERR_PNPM_OUTDATED_LOCKFILE` as expected. `pnpm list -r --depth -1 --json` identified exactly the five intended private packages and the private workspace root. `pnpm lint`, `pnpm test:unit` and `pnpm build` invoked all five placeholders; the three corresponding `pnpm --filter @ods-reference/react` commands invoked the React placeholders.

The first root command attempt used Corepack for the outer command while a different pnpm version remained on `PATH`, so the nested command failed with `ERR_PNPM_BAD_PM_VERSION`. Selecting pnpm `11.25.0` on the command-local `PATH` resolved the mismatch; no default version or startup configuration was changed.

**Limitations:** All package check and build commands are placeholders and do not perform real checks, tests or builds. There are no apps, API contract, mock implementation or development servers yet.
