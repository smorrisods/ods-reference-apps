import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const semanticRelease = join(dirname(require.resolve('semantic-release/package.json')), 'bin/semantic-release.js');
const args = process.argv.slice(2);

if (args.length > 1 || args[0]?.startsWith('-') || args[0] === '') {
	console.error('Usage: pnpm release:preview [remote-branch]');
	process.exit(1);
}

const branch = args[0] ?? 'main';
const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
const temporaryDirectory = await mkdtemp(join(tmpdir(), 'ods-release-preview-'));
const clone = join(temporaryDirectory, 'repository');

try {
	execFileSync('git', ['clone', '--no-local', '--single-branch', '--branch', branch, '--', remote, clone], {
		stdio: 'inherit',
	});
	await copyFile(join(root, '.releaserc.json'), join(clone, '.releaserc.json'));
	execFileSync(process.execPath, [semanticRelease, '--dry-run', '--no-ci', '--branches', branch], {
		cwd: clone,
		stdio: 'inherit',
	});
} finally {
	await rm(temporaryDirectory, { recursive: true, force: true });
}
