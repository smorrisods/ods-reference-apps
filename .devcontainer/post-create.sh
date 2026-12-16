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

. "${NVM_DIR:?NVM_DIR must point to the Node feature nvm installation}/nvm.sh"
nvm install "$(cat .nvmrc)"
nvm alias default "$(cat .nvmrc)"

package_manager="$(node -p "require('./package.json').packageManager")"
corepack enable
corepack prepare "$package_manager" --activate
if [ "$(pnpm --version)" != "${package_manager#pnpm@}" ]; then
	echo "The active pnpm version does not match packageManager: $package_manager" >&2
	exit 1
fi

pnpm install --frozen-lockfile
