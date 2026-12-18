# Browser and visual testing

Each app owns its browser tests and configuration. See the [production browser smoke tests](../README.md#production-browser-smoke-tests) for the existing three-app E2E commands, prerequisites and side effects.

## App-owned E2E and VRT

Each app keeps its `*.e2e.mjs` and `*.vrt.mjs` tests under its own `e2e/tests/` directory. Visual baselines belong in each page's adjacent `vrt-snapshots/` directory, with a separate image for each Playwright project but no operating system or architecture suffix, as in ODS. E2E tests run against root and subpath builds; VRT currently runs against the root build only. Both default to desktop Chromium, Firefox and WebKit. Next.js also offers an opt-in `mobile-chromium` project; its visual baseline has not been generated.

The primary VRT workflow is the [Dev Container](../.devcontainer/README.md), where the pinned browsers run directly without nested Docker. Run `pnpm --filter @ods-reference/react test:e2e` or `pnpm --filter @ods-reference/react test:vrt` in its terminal, substituting `nextjs` or `angular` for the other apps. Playwright arguments are forwarded, for example `pnpm --filter @ods-reference/nextjs test:e2e --project=firefox --grep "community programs"`. Each VRT smoke test waits for mock content, its rendered program list, the illustration and fonts without matching exact heading text. Like ODS, it permits up to 2% of pixels to differ above Playwright's per-pixel threshold, which can also hide smaller visual regressions.

In the configured Dev Container, run `pnpm --filter @ods-reference/react test:vrt:update` to update that app's snapshots explicitly, substituting `nextjs` or `angular` as needed; inspect the images and Git diff, then run `test:vrt` again. The command modifies the shared workspace directly and verifies the image marker, browser path and pinned tool versions. Avoid concurrent edits or tests during an update. A container runtime remains necessary on the host or remote machine even though no Docker CLI or daemon is needed inside the Dev Container.

## Baseline environment

The Dev Container's `.devcontainer/Dockerfile` pins `mcr.microsoft.com/playwright:v1.65.2-noble` by digest to the apps' Playwright version, Node `24.22.3` and pnpm `11.25.0`. The Node archive is selected for `amd64` or `arm64` and verified against Node's published checksum.

Each app's desktop Chromium, Firefox and WebKit baselines were generated and compared in Linux `arm64` using the pinned image; use that same environment for comparisons and updates. OS and architecture are no longer in the filename, so other environments, including Linux `amd64`, will compare against or overwrite the same baseline and may render differently. `amd64` has not been validated; CI must use the same canonical environment or the team must deliberately agree on and review replacement baselines before changing it. The runners do not enforce architecture. A normal VRT run fails when its matching baseline is missing; host-local runs cannot update baselines through the supported commands. A local macOS screenshot is not a substitute for a Linux baseline.

E2E and VRT use list, HTML and JUnit reports. JUnit files are written under each app's ignored `e2e/test-results/junit/<app>/<mode>/<profile>/results.xml`, keeping root, subpath and visual reports separate. Playwright retries failures twice when `CI` is set and does not retry locally. CI jobs, JUnit upload, automatic artifact publishing, additional visual coverage and deployed-site coverage are separate future work.
