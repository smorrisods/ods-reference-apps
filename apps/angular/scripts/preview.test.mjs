import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(new URL('../../nextjs/package.json', import.meta.url));
const { preview } = await import(pathToFileURL(require.resolve('vite')).href);

for (const base of ['/', '/examples/angular', '/examples/angular/']) {
	test(`serves the Angular preview at ${base}`, async (t) => {
		const directory = await mkdtemp(join(tmpdir(), 'angular-preview-test-'));
		t.after(() => rm(directory, { recursive: true }));
		await writeFile(join(directory, 'index.html'), 'Angular preview');
		const server = await preview({
			configFile: fileURLToPath(new URL('../preview.config.mjs', import.meta.url)),
			base,
			build: { outDir: directory },
			preview: { host: '127.0.0.1', port: 0, strictPort: true },
			logLevel: 'silent',
		});
		t.after(
			() => new Promise((resolve, reject) => server.httpServer.close((error) => (error ? reject(error) : resolve()))),
		);
		const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
		const resolvedBase = base === '/' ? base : '/examples/angular/';
		const page = await fetch(`${origin}${resolvedBase}`, { redirect: 'manual' });
		assert.equal(page.status, 200);
		assert.match(await page.text(), /Angular preview/);
		const deepLink = await fetch(`${origin}${resolvedBase}en/programs?page=2`, { redirect: 'manual' });
		assert.equal(deepLink.status, 200);
		assert.match(await deepLink.text(), /Angular preview/);
		if (base !== '/') {
			const redirect = await fetch(`${origin}/examples/angular?sample=one%20two&x=1`, { redirect: 'manual' });
			assert.equal(redirect.status, 308);
			assert.equal(redirect.headers.get('location'), '/examples/angular/?sample=one%20two&x=1');
			assert.notEqual((await fetch(`${origin}/examples/angular/missing.js`, { redirect: 'manual' })).status, 308);
		}
	});
}
