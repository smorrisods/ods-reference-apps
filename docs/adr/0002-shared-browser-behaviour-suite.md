# 2. Shared browser behaviour suite

**Status:** Superseded by [ADR 0004](./0004-app-owned-browser-suites.md).

## Context

[DS-2954](https://ontariodotca.atlassian.net/browse/DS-2954) places Playwright outside the initial scaffold and expects apps to own their tests and tooling. The three independent implementations should nevertheless demonstrate the same externally observable behaviour.

## Decision

Keep app-specific unit tests and framework tooling with each app. Share one framework-independent Playwright behaviour suite in `tooling/playwright`, run independently against each app's built artifact at root and its own subpath. The suite interacts through browser and HTTP behaviour rather than importing app, framework, ODS or mock source.

## Consequences

A single suite reduces drift in shared behavioural expectations without coupling the apps' implementations. The current Chromium smoke test checks the service-worker URL and scope, mocked program responses, three rendered programs and Refresh; it does not establish full product equivalence. Other browsers, visual regression, deployed hosting, worker-startup failure and slashless redirects are outside this suite. The existing app/service boundary checker does not scan the Playwright tooling.
