import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

export function checkDevContainer({
	enabled,
	marker,
	platform,
	browserPath,
	node,
	expectedNode,
	pnpm,
	expectedPnpm,
	playwright,
	imagePlaywright,
}) {
	if (!enabled || !marker || platform !== 'linux' || browserPath !== '/ms-playwright') {
		throw new Error('Update visual baselines from the configured Dev Container with test:vrt:update.');
	}
	if (node !== expectedNode || pnpm !== expectedPnpm || playwright !== imagePlaywright) {
		throw new Error('Dev Container Node, pnpm or Playwright versions do not match the workspace and image.');
	}
}

export function verifyDevContainer(root) {
	const rootPackage = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
	const appPackage = JSON.parse(readFileSync(new URL('apps/angular/package.json', root), 'utf8'));
	const installed = createRequire(import.meta.url)('@playwright/test/package.json').version;
	const imageFile = '/etc/ods-reference-playwright-version';
	const result = spawnSync('pnpm', ['--version'], { encoding: 'utf8' });
	if (result.error) throw result.error;
	if (result.status !== 0) throw new Error(`Could not check pnpm version: ${result.stderr}`);
	checkDevContainer({
		enabled: process.env.ODS_VRT_DEVCONTAINER === '1',
		marker: existsSync('/etc/ods-reference-devcontainer'),
		platform: process.platform,
		browserPath: process.env.PLAYWRIGHT_BROWSERS_PATH,
		node: process.version,
		expectedNode: `v${readFileSync(new URL('.nvmrc', root), 'utf8').trim()}`,
		pnpm: result.stdout.trim(),
		expectedPnpm: rootPackage.packageManager.replace(/^pnpm@/, ''),
		playwright: installed,
		imagePlaywright: existsSync(imageFile) ? readFileSync(imageFile, 'utf8').trim() : '',
	});
	if (installed !== appPackage.devDependencies['@playwright/test']) {
		throw new Error('Installed Playwright does not match the Angular dependency.');
	}
}
