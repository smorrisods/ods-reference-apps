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
	for (const [app, content] of [
		['react', 'React'],
		['nextjs', 'Next.js'],
		['angular', 'Angular'],
	]) {
		const redirect = await fetch(`${origin}/examples/${app}?sample=one%20two&x=1`, { redirect: 'manual' });
		assert.equal(redirect.status, 308);
		assert.equal(redirect.headers.get('location'), `/examples/${app}/?sample=one%20two&x=1`);
		assert.equal(await (await fetch(`${origin}/examples/${app}?sample=1`)).text(), content);
	}
	assert.notEqual((await fetch(`${origin}/`, { redirect: 'manual' })).status, 308);
	assert.notEqual((await fetch(`${origin}/examples/react/missing`, { redirect: 'manual' })).status, 308);
	assert.notEqual((await fetch(`${origin}/examples/nextjs/missing`, { redirect: 'manual' })).status, 308);
	assert.notEqual((await fetch(`${origin}/examples/angular/missing`, { redirect: 'manual' })).status, 308);
	assert.equal((await fetch(`${origin}/examples/react/missing.js`)).status, 404);
	assert.equal(await (await fetch(`http://localhost:${address.port}/examples/react/`)).text(), 'React');
});

async function listenOnIpv6(t, listener, port = 0) {
	try {
		await new Promise((resolveListen, reject) => {
			listener.once('error', reject);
			listener.listen(port, '::1', resolveListen);
		});
		return true;
	} catch (error) {
		if (error.code !== 'EAFNOSUPPORT' && error.code !== 'EADDRNOTAVAIL') throw error;
		t.skip('IPv6 loopback is unavailable');
		return false;
	}
}

test('serves the demos over IPv6 loopback when available', async (t) => {
	const probe = createServer();
	if (!(await listenOnIpv6(t, probe))) return;
	await new Promise((resolveClose) => probe.close(resolveClose));
	const directories = await fixtures(t);
	const instance = await startDemoPreview({ ...directories, port: 0 });
	t.after(() => instance.close());
	const port = instance.server.httpServer.address().port;
	for (const [app, content] of [
		['react', 'React'],
		['nextjs', 'Next.js'],
		['angular', 'Angular'],
	]) {
		assert.equal(await (await fetch(`http://[::1]:${port}/examples/${app}/`)).text(), content);
	}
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

test('reports an occupied IPv6 port and releases the IPv4 listener', async (t) => {
	const directories = await fixtures(t);
	const listener = createServer();
	if (!(await listenOnIpv6(t, listener))) return;
	t.after(() => new Promise((resolveClose) => listener.close(resolveClose)));
	const port = listener.address().port;
	await assert.rejects(startDemoPreview({ ...directories, port }), { code: 'EADDRINUSE' });
	const ipv4 = createServer();
	await new Promise((resolveListen) => ipv4.listen(port, '127.0.0.1', resolveListen));
	await new Promise((resolveClose) => ipv4.close(resolveClose));
});
