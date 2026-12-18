# Development container

The VS Code Dev Container provides the primary visual regression workflow for all three apps. Like the ODS Dev Container, it runs Playwright directly inside the development container; no Docker CLI or nested Docker daemon is needed there. A host or remote container runtime is still required to create and run the Dev Container.

## Setup

Install VS Code and its Dev Containers extension, start a compatible container runtime, open the repository, and select **Dev Containers: Reopen in Container**. Rebuild the container after changing its Dockerfile or configuration. The first creation installs workspace dependencies with the frozen lockfile. The runtime needs network access to obtain the image, system packages and workspace dependencies.

The container uses `.devcontainer/Dockerfile`, which pins the Playwright image and browsers, Node `24.22.3` and pnpm `11.25.0`. Its setup checks those versions against `.nvmrc`, `packageManager` and each app's Playwright dependency. Unlike ODS's Ubuntu base and browser download, this image provides the browser libraries and fonts used for the baselines. It uses the non-root `pwuser`; passwordless `sudo` is limited to `chown` for the isolated dependency volumes. The Playwright VS Code extension is recommended.

Named volumes isolate the root and all five app/service `node_modules` directories and the pnpm store from host dependencies. They are specific to the Dev Container, persist across rebuilds and start empty rather than copying host dependencies. Playwright browsers are supplied by the image. Builds and generated files outside those volumes remain in the shared workspace. The setup also configures the Git commit-message hook in that checkout.
