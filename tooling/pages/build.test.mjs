import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { appBases, assemblePages } from './build.mjs';

test('build bases use the Pages mount and separate worker scopes', () => {
	assert.deepEqual(appBases(''), {
		react: '/examples/react/',
		nextjs: '/examples/nextjs/',
		angular: '/examples/angular/',
	});
	assert.deepEqual(appBases('/repo'), {
		react: '/repo/examples/react/',
		nextjs: '/repo/examples/nextjs/',
		angular: '/repo/examples/angular/',
	});
	for (const value of [undefined, '/', 'repo', '/repo/', '//repo', '/a/../b', '/a?query', '/a#fragment']) {
		assert.throws(() => appBases(value), /Pages base path/);
	}
});

test('assembles all artifacts and rejects an existing output directory', async () => {
	const temp = await mkdtemp(join(tmpdir(), 'ods-pages-test-'));
	try {
		for (const path of ['apps/react/dist', 'apps/nextjs/dist', 'apps/angular/dist/angular-proof/browser']) {
			await mkdir(join(temp, path), { recursive: true });
			await writeFile(join(temp, path, 'mockServiceWorker.js'), path);
		}
		const output = join(temp, 'site');
		await assemblePages(output, temp);
		for (const [name, path] of [
			['react', 'apps/react/dist'],
			['nextjs', 'apps/nextjs/dist'],
			['angular', 'apps/angular/dist/angular-proof/browser'],
		]) {
			assert.equal(await readFile(join(output, 'examples', name, 'mockServiceWorker.js'), 'utf8'), path);
			assert.match(await readFile(join(output, 'index.html'), 'utf8'), new RegExp(`href="./examples/${name}/"`));
		}
		await assert.rejects(assemblePages(output, temp), { code: 'EEXIST' });
	} finally {
		await rm(temp, { recursive: true });
	}
});
