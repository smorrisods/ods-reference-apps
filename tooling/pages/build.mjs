import { spawnSync } from 'node:child_process';
import { cp, mkdir } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const apps = [
	{ name: 'react', flag: '--base', output: 'apps/react/dist' },
	{ name: 'nextjs', flag: '--base', output: 'apps/nextjs/dist' },
	{ name: 'angular', flag: '--base-href', output: 'apps/angular/dist/angular-proof/browser' },
];

export function appBases(basePath) {
	if (
		typeof basePath !== 'string' ||
		(basePath !== '' &&
			(!basePath.startsWith('/') ||
				basePath
					.slice(1)
					.split('/')
					.some((part) => !/^[a-zA-Z0-9._~-]+$/.test(part) || part === '.' || part === '..')))
	) {
		throw new Error('Pages base path must be empty or an absolute URL-safe path without a trailing slash.');
	}
	return Object.fromEntries(apps.map(({ name }) => [name, `${basePath}/examples/${name}/`]));
}

export async function assemblePages(output, sourceRoot = root) {
	await mkdir(output);
	await mkdir(resolve(output, 'examples'));
	await cp(resolve(root, 'tooling/pages/index.html'), resolve(output, 'index.html'));
	for (const app of apps) {
		await cp(resolve(sourceRoot, app.output), resolve(output, 'examples', app.name), { recursive: true });
	}
}

function run(args) {
	const result = spawnSync('pnpm', args, { cwd: root, stdio: 'inherit' });
	if (result.error) throw result.error;
	if (result.signal) throw new Error(`pnpm terminated by ${result.signal}.`);
	if (result.status !== 0) throw new Error(`pnpm ${args.join(' ')} failed with exit status ${result.status}.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const bases = appBases(process.env.PAGES_BASE_PATH);
	const output = process.env.PAGES_OUTPUT_DIR;
	if (!output || !isAbsolute(output)) throw new Error('PAGES_OUTPUT_DIR must be an absolute path to a new directory.');
	run(['--filter', '@ods-reference/api', 'build']);
	for (const app of apps) {
		run(['--filter', `@ods-reference/${app.name}`, 'build', `${app.flag}=${bases[app.name]}`]);
	}
	await assemblePages(resolve(output));
}
