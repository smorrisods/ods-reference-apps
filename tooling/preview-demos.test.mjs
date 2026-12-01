import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startDemoPreview } from './preview-demos.mjs';

async function fixtures(t) {
	const directory = await mkdtemp(join(tmpdir(), 'ods-demo-test-'));
	t.after(() => rm(directory, { recursive: true }));
	const reactDir = join(directory, 'react');
	const nextjsDir = join(directory, 'nextjs');
	const angularDir = join(directory, 'angular');
	for (const [path, content] of [
		[reactDir, 'React'],
		[nextjsDir, 'Next.js'],
		[angularDir, 'Angular'],
	]) {
		await mkdir(path);
		await writeFile(join(path, 'index.html'), content);
		await writeFile(join(path, 'mockServiceWorker.js'), `${content} worker`);
	}
	return { reactDir, nextjsDir, angularDir };
}

test('serves all exports and their workers under separate paths', async (t) => {
	const directories = await fixtures(t);
	const instance = await startDemoPreview({ ...directories, port: 0 });
	t.after(() => instance.close());
	const address = instance.server.httpServer.address();
	const origin = `http://127.0.0.1:${address.port}`;

	for (const [app, content] of [
		['react', 'React'],
		['nextjs', 'Next.js'],
		['angular', 'Angular'],
	]) {
		assert.equal(await (await fetch(`${origin}/examples/${app}/`)).text(), content);
		assert.equal(await (await fetch(`${origin}/examples/${app}/mockServiceWorker.js`)).text(), `${content} worker`);
	}
	assert.equal((await fetch(`${origin}/examples/react/missing.js`)).status, 404);
});

test('reports an occupied port instead of silently choosing another', async (t) => {
	const directories = await fixtures(t);
	const listener = createServer();
	await new Promise((resolveListen) => listener.listen(0, '127.0.0.1', resolveListen));
	t.after(() => new Promise((resolveClose) => listener.close(resolveClose)));
	await assert.rejects(startDemoPreview({ ...directories, port: listener.address().port }), /already in use/i);
});

test('fails when an export is missing', async (t) => {
	const directories = await fixtures(t);
	await rm(directories.angularDir, { recursive: true });
	await assert.rejects(startDemoPreview({ ...directories, port: 0 }), { code: 'ENOENT' });
});
