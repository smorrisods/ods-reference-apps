import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { rebaseDemoAssets } from './build-demo.mjs';

test('rebases ODS theme and shadow font URLs without modifying the worker', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-angular-demo-test-'));
	t.after(() => rm(directory, { recursive: true }));
	const input = 'url(/assets/fonts/a.woff2) url("/assets/fonts/b.woff2") ../../../fonts/c.woff2';
	for (const name of ['index.html', 'styles.css', 'main.js', 'mockServiceWorker.js']) {
		await writeFile(join(directory, name), input);
	}
	await rebaseDemoAssets(directory, '/examples/angular/');
	for (const name of ['index.html', 'styles.css', 'main.js']) {
		assert.equal(
			await readFile(join(directory, name), 'utf8'),
			'url(/examples/angular/assets/fonts/a.woff2) url("/examples/angular/assets/fonts/b.woff2") /examples/angular/assets/fonts/c.woff2',
		);
	}
	assert.equal(await readFile(join(directory, 'mockServiceWorker.js'), 'utf8'), input);
});

test('rejects invalid build base paths before starting the build', () => {
	for (const base of ['examples/angular/', '/examples/angular', '/examples/../angular/', '//']) {
		const result = spawnSync(
			process.execPath,
			[fileURLToPath(new URL('./build-demo.mjs', import.meta.url)), `--base-href=${base}`],
			{
				encoding: 'utf8',
			},
		);
		assert.notEqual(result.status, 0);
		assert.match(result.stderr, /demo base href must start and end with/);
	}
});
