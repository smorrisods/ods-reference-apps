import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { addStaticHostFallback, parseBuildArgs, rebaseAssets } from './build.mjs';

test('rebases ODS theme and shadow font URLs without modifying the worker', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-angular-demo-test-'));
	t.after(() => rm(directory, { recursive: true }));
	const input = 'url(/assets/fonts/a.woff2) url("/assets/fonts/b.woff2") ../../../fonts/c.woff2';
	for (const name of ['index.html', 'styles.css', 'main.js', 'mockServiceWorker.js']) {
		await writeFile(join(directory, name), input);
	}
	await rebaseAssets(directory, '/examples/angular/');
	for (const name of ['index.html', 'styles.css', 'main.js']) {
		assert.equal(
			await readFile(join(directory, name), 'utf8'),
			'url(/examples/angular/assets/fonts/a.woff2) url("/examples/angular/assets/fonts/b.woff2") /examples/angular/assets/fonts/c.woff2',
		);
	}
	assert.equal(await readFile(join(directory, 'mockServiceWorker.js'), 'utf8'), input);
});

test('copies index.html to 404.html for static-host deep links', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'ods-angular-fallback-test-'));
	t.after(() => rm(directory, { recursive: true }));
	await writeFile(join(directory, 'index.html'), '<app-root></app-root>');
	await addStaticHostFallback(directory);
	assert.equal(await readFile(join(directory, '404.html'), 'utf8'), '<app-root></app-root>');
});

test('normalizes root and subpath build bases', () => {
	for (const [args, expected] of [
		[[], '/'],
		[['--base-href=/'], '/'],
		[['--base-href=/examples/angular'], '/examples/angular/'],
		[['--base-href=/examples/angular/'], '/examples/angular/'],
	]) {
		assert.equal(parseBuildArgs(args), expected);
	}
});

test('rejects invalid build arguments before starting the build', () => {
	for (const args of [
		['--base-href='],
		['--base-href=examples/angular/'],
		['--base-href=/examples/../angular/'],
		['--base-href=/examples/./angular/'],
		['--base-href=//'],
		['--base-href=/examples//angular'],
		['--base-href=/examples/angular//'],
		['--base-href=/examples/angular?query=1'],
		['--base-href=/examples/angular#fragment'],
		['--configuration=development'],
		['--base-href=/examples/angular', '--watch'],
	]) {
		const result = spawnSync(process.execPath, [fileURLToPath(new URL('./build.mjs', import.meta.url)), ...args], {
			encoding: 'utf8',
		});
		assert.notEqual(result.status, 0);
		assert.match(result.stderr, /base href must start with|Usage:/);
	}
});
