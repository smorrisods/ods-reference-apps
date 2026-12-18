import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifyDevContainer } from './devcontainer.mjs';
import { getBase, getTarget } from './targets.mjs';

const [mode, ...args] = process.argv.slice(2);
if (!['e2e', 'vrt', 'update'].includes(mode)) throw new Error('Expected test mode: e2e, vrt or update.');
if (args.some((arg) => arg === '-u' || arg.startsWith('--update-snapshots'))) {
	throw new Error('Update visual baselines using test:vrt:update in the Dev Container.');
}
if (mode === 'update') verifyDevContainer(new URL('../../../', import.meta.url));
const target = getTarget('angular');
const toolingDirectory = fileURLToPath(new URL('.', import.meta.url));
const playwrightCli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
let child;
let interrupted;

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => {
		if (interrupted) return;
		interrupted = signal;
		if (child) child.kill(signal === 'SIGTERM' && child.spawnfile === process.execPath ? 'SIGINT' : signal);
	});
}

async function run(command, args, { cwd = target.root, env = process.env } = {}) {
	if (interrupted) process.exit(interrupted === 'SIGINT' ? 130 : 143);
	child = spawn(command, args, { cwd, stdio: 'inherit', env });
	const result = await new Promise((resolve, reject) => {
		child.once('error', reject);
		child.once('exit', (status, signal) => resolve({ status, signal }));
	});
	child = undefined;
	if (interrupted) process.exit(interrupted === 'SIGINT' ? 130 : 143);
	if (result.signal) throw new Error(`${command} terminated by ${result.signal}.`);
	if (result.status !== 0) process.exit(result.status ?? 1);
}

await run('pnpm', ['--filter', '@ods-reference/api', 'build']);
const projects = args.some((arg) => arg === '--project' || arg.startsWith('--project='))
	? []
	: ['--project=chromium', '--project=firefox', '--project=webkit'];
for (const profile of mode === 'e2e' ? ['root', 'subpath'] : ['root']) {
	const base = getBase(target.name, profile);
	const buildArgs = ['--filter', target.package, 'build'];
	if (profile === 'subpath') buildArgs.push(`${target.baseFlag}=${base}`);
	await run('pnpm', buildArgs);
	await run(
		process.execPath,
		[playwrightCli, 'test', ...projects, ...(mode === 'update' ? ['--update-snapshots'] : []), ...args],
		{
			cwd: toolingDirectory,
			env: { ...process.env, ODS_E2E_PROFILE: profile, ODS_TEST_MODE: mode === 'update' ? 'vrt' : mode },
		},
	);
}
