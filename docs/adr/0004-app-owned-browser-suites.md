# 4. App-owned browser suites

**Status:** Accepted and implemented. Supersedes [ADR 0002](./0002-shared-browser-behaviour-suite.md).

## Context

The proof apps are independent implementations, and the user directed that each application and service own its tests rather than share a test suite. The previous browser suite exercised all three apps from a shared tooling package.

## Decision

Each app owns its Playwright dependencies, configuration, runner, tests and reports under its own package. Each suite independently tests its production build at root and its own subpath; the root command runs these suites sequentially. Service tests and the local API explorer's browser tests remain separate.

## Consequences

The initial app suites intentionally duplicate behavioural checks, allowing each app to evolve its own coverage without a shared test or fixture dependency. Changes to equivalent behaviour may need to be updated separately in each suite. The apps still build against the shared API and mock service, so their browser commands must not run concurrently in one checkout. Chromium and local static previews do not establish coverage of other browsers, visual regression or deployed hosting.
