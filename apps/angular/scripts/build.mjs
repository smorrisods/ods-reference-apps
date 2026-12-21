import { copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function rebaseAssets(directory, base) {
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		if (!entry.isFile() || !/\.(html|css|js)$/.test(entry.name) || entry.name === 'mockServiceWorker.js') continue;
		const path = resolve(directory, entry.name);
		const source = await readFile(path, 'utf8');
		// ODS 9.2.2 embeds root-relative theme URLs and document-relative shadow-style fonts.
		const updated = source
			.replace(/url\((["']?)\/assets\//g, (_match, quote) => `url(${quote}${base}assets/`)
			.replaceAll('../../../fonts/', `${base}assets/fonts/`);
		if (updated !== source) await writeFile(path, updated);
	}
}

// Static hosts such as GitHub Pages serve 404.html for unknown paths, which lets client-side routes load on refresh.
export async function addStaticHostFallback(directory) {
	await copyFile(resolve(directory, 'index.html'), resolve(directory, '404.html'));
}

export function parseBuildArgs(args) {
	if (args.length > 1 || (args.length === 1 && (!args[0].startsWith('--base-href=') || args[0] === '--base-href='))) {
		throw new Error('Usage: pnpm --filter @ods-reference/angular build [--base-href=/path/]');
	}
	const input = args[0]?.slice('--base-href='.length) ?? '/';
	const base = input.endsWith('/') ? input : `${input}/`;
	const segments = base.split('/').slice(1, -1);
	if (
		!base.startsWith('/') ||
		segments.some((part) => !/^[a-zA-Z0-9._~-]+$/.test(part) || part === '.' || part === '..')
	) {
		throw new Error('The base href must start with / and use URL-safe path segments.');
	}
	return base;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const base = parseBuildArgs(process.argv.slice(2));
	const result = spawnSync(
		process.execPath,
		[
			fileURLToPath(new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url)),
			'build',
			'--configuration=production',
			`--base-href=${base}`,
		],
		{ stdio: 'inherit' },
	);
	if (result.error) throw result.error;
	if (result.signal) throw new Error(`Angular build terminated by ${result.signal}.`);
	if (result.status !== 0) process.exitCode = result.status ?? 1;
	else {
		const output = fileURLToPath(new URL('../dist/angular-proof/browser/', import.meta.url));
		await rebaseAssets(output, base);
		await addStaticHostFallback(output);
	}
}
