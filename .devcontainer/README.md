# Development container

The optional [Dev Container](https://containers.dev/) uses the repository's `.nvmrc` and `packageManager` pins and installs dependencies with the frozen lockfile. It forwards ports 3000, 4200 and 5173 for the Next.js, Angular and React development servers.

With Docker running and the VS Code Dev Containers extension installed, open this repository and select **Dev Containers: Reopen in Container**. The first creation installs Node, pnpm and workspace dependencies; subsequent in-container terminals can use the commands in the [main README](../README.md).

Named volumes isolate the root and all five package `node_modules` directories and the pnpm store from host dependencies. New volumes do not copy existing host dependencies; they persist across container rebuilds and are specific to the dev container. Other generated output remains in the workspace. The setup does not install Playwright browsers or Docker-in-Docker.

The `prepare` script also configures the Git commit-message hook in the shared checkout. The `node` feature is pinned in `devcontainer-lock.json`; update that lock file with the Dev Containers tooling when changing the feature.
