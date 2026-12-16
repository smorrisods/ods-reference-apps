import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const script = fileURLToPath(new URL('./preview-release.mjs', import.meta.url));

test('previews remote history without changing checkout or remote refs', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-release-test-'));
	const checkout = join(directory, 'checkout');
	const remote = join(directory, 'remote.git');
	const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

	try {
		git(directory, 'init', '--initial-branch=main', checkout);
		await writeFile(join(checkout, 'example.txt'), 'example\n');
		git(checkout, 'add', 'example.txt');
		git(
			checkout,
			'-c',
			'user.name=Release Test',
			'-c',
			'user.email=release@example.test',
			'commit',
			'-m',
			'feat: add example',
		);
		git(checkout, 'switch', '-c', 'feature/preview');
		await writeFile(join(checkout, 'feature.txt'), 'feature\n');
		git(checkout, 'add', 'feature.txt');
		git(
			checkout,
			'-c',
			'user.name=Release Test',
			'-c',
			'user.email=release@example.test',
			'commit',
			'-m',
			'feat: add feature',
		);
		git(checkout, 'switch', 'main');
		git(directory, 'clone', '--bare', checkout, remote);
		git(checkout, 'remote', 'add', 'origin', pathToFileURL(remote).href);
		const checkoutRefs = git(checkout, 'show-ref');
		const remoteRefs = git(directory, '--git-dir', remote, 'show-ref');
		const preview = spawnSync(process.execPath, [script], { cwd: checkout, encoding: 'utf8' });

		assert.equal(preview.status, 0, preview.stderr);
		assert.match(preview.stdout, /1\.0\.0/);
		assert.match(preview.stdout, /add example/);
		assert.doesNotMatch(preview.stdout, /add feature/);
		const featurePreview = spawnSync(process.execPath, [script, 'feature/preview'], {
			cwd: checkout,
			encoding: 'utf8',
		});
		assert.equal(featurePreview.status, 0, featurePreview.stderr);
		assert.match(featurePreview.stdout, /add feature/);
		assert.equal(git(checkout, 'show-ref'), checkoutRefs);
		assert.equal(git(directory, '--git-dir', remote, 'show-ref'), remoteRefs);
		assert.equal(git(checkout, 'status', '--porcelain'), '');

		const invalid = spawnSync(process.execPath, [script, '--no-dry-run'], { cwd: checkout, encoding: 'utf8' });
		assert.notEqual(invalid.status, 0);
		assert.match(invalid.stderr, /Usage:/);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});
