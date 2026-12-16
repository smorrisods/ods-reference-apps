# 3. Production browser mock and static Pages delivery

**Status:** Accepted and implemented for the proof apps. The user reports that an earlier Pages demo was deployed and confirmed; deployment of the later API foundation revision is not established.

## Context

[DS-2954](https://ontariodotca.atlassian.net/browse/DS-2954) leaves deployment outside the scaffold. A public static demonstration of all three independent apps needs mocked backend behaviour and non-overlapping browser service-worker scopes.

## Decision

Include the shared MSW browser worker in each app's ordinary static production build and start it before the program proof runs. Build the apps under separate paths and assemble a GitHub Pages landing page with links to each app. The current workflow supports manual dispatch and also has a branch-specific push trigger. This is demo delivery, not a production backend or a replacement for CI.

## Consequences

The static site and mock data are public, and no server-side API is supplied. Service workers require HTTPS or localhost, persist in browsers and must use separate origins or non-overlapping scopes. Static hosting must handle directory paths correctly; local preview redirects are not included in the artifact. The user-confirmed earlier demo does not establish the hosting behaviour of the new API revision, its new contract endpoints, or every redirect and environment configuration. Only the default program-list proof is currently mocked; the remaining endpoints and locale behaviour are planned.
