import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
if (args.length > 1 || (args[0] && (!args[0].startsWith('--base=') || args[0] === '--base='))) {
	throw new Error('Usage: pnpm --filter @ods-reference/nextjs build:demo [--base=/path]');
}

const basePath = args[0]?.slice('--base='.length) ?? '';
const result = spawnSync(
	process.execPath,
	[fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url)), 'build', '--webpack'],
	{
		stdio: 'inherit',
		env: { ...process.env, ODS_DEMO_BUILD: '1', ODS_DEMO_BASE_PATH: basePath === '/' ? '' : basePath },
	},
);

if (result.error) throw result.error;
if (result.signal) throw new Error(`Next.js demo build terminated by ${result.signal}.`);
process.exitCode = result.status ?? 1;
