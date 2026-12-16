import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseBuildArgs } from './base-path.mjs';

const basePath = parseBuildArgs(process.argv.slice(2));
const result = spawnSync(
	process.execPath,
	[fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url)), 'build', '--webpack'],
	{
		stdio: 'inherit',
		env: { ...process.env, ODS_STATIC_BUILD: '1', ODS_BASE_PATH: basePath },
	},
);

if (result.error) throw result.error;
if (result.signal) throw new Error(`Next.js build terminated by ${result.signal}.`);
process.exitCode = result.status ?? 1;
