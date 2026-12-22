#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

for directory in node_modules apps/react/node_modules apps/nextjs/node_modules apps/angular/node_modules \
	services/api/node_modules services/mock-api/node_modules .pnpm-store; do
	if ! mountpoint -q "$directory"; then
		echo "Expected an isolated volume at $directory" >&2
		exit 1
	fi
	sudo chown -R "$(id -u):$(id -g)" "$directory"
done

package_manager="$(node -p "require('./package.json').packageManager")"
if [ "$(node --version)" != "v$(cat .nvmrc)" ]; then
	echo "The container Node version does not match .nvmrc" >&2
	exit 1
fi
if [ "$(pnpm --version)" != "${package_manager#pnpm@}" ]; then
	echo "The active pnpm version does not match packageManager: $package_manager" >&2
	exit 1
fi
for app in react nextjs angular; do
	playwright_version="$(node -p "require('./apps/$app/package.json').devDependencies['@playwright/test']")"
	if [ "$(cat /etc/ods-reference-playwright-version)" != "$playwright_version" ]; then
		echo "The container Playwright image does not match the $app dependency" >&2
		exit 1
	fi
done

pnpm install --frozen-lockfile
