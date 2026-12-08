import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getBase, getTarget } from './targets.mjs';

if (process.argv.length !== 3)
	throw new Error('Usage: pnpm --filter @ods-reference/playwright test:e2e <react|nextjs|angular>');
const target = getTarget(process.argv[2]);
const toolingDirectory = fileURLToPath(new URL('.', import.meta.url));
const playwrightCli = fileURLToPath(new URL('./node_modules/@playwright/test/cli.js', import.meta.url));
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
for (const profile of ['root', 'subpath']) {
	const base = getBase(target.name, profile);
	const buildArgs = ['--filter', target.package, 'build'];
	if (profile === 'subpath') buildArgs.push(`${target.baseFlag}=${base}`);
	await run('pnpm', buildArgs);
	await run(process.execPath, [playwrightCli, 'test'], {
		cwd: toolingDirectory,
		env: { ...process.env, ODS_E2E_APP: target.name, ODS_E2E_PROFILE: profile },
	});
}
