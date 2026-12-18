import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkDevContainer } from './devcontainer.mjs';

const valid = {
	enabled: true,
	marker: true,
	platform: 'linux',
	browserPath: '/ms-playwright',
	node: 'v24.22.3',
	expectedNode: 'v24.22.3',
	pnpm: '11.25.0',
	expectedPnpm: '11.25.0',
	playwright: '1.65.2',
	imagePlaywright: '1.65.2',
};

test('allows updates only in the configured container with matching pins', () => {
	assert.doesNotThrow(() => checkDevContainer(valid));
	for (const change of [
		{ enabled: false },
		{ marker: false },
		{ platform: 'darwin' },
		{ browserPath: '/other' },
		{ node: 'v24.0.0' },
		{ pnpm: '11.0.0' },
		{ playwright: '1.0.0' },
	]) {
		assert.throws(() => checkDevContainer({ ...valid, ...change }), /Dev Container/);
	}
});

test('Dev Container configuration uses its Dockerfile', () => {
	const configPath = fileURLToPath(new URL('../../../.devcontainer/devcontainer.json', import.meta.url));
	const config = JSON.parse(readFileSync(configPath, 'utf8'));
	const dockerfile = resolve(dirname(configPath), config.build.dockerfile);
	assert.equal(dockerfile, join(dirname(configPath), 'Dockerfile'));
	assert.match(readFileSync(dockerfile, 'utf8'), /FROM mcr\.microsoft\.com\/playwright:/);
});

test('rejects snapshot update flags in all runner modes', () => {
	const runner = fileURLToPath(new URL('run.mjs', import.meta.url));
	for (const mode of ['e2e', 'vrt', 'update']) {
		for (const flag of ['-u', '--update-snapshots=all']) {
			const result = spawnSync(process.execPath, [runner, mode, flag], {
				encoding: 'utf8',
				env: { ...process.env, ODS_VRT_DOCKER: '1' },
			});
			assert.notEqual(result.status, 0);
			assert.match(result.stderr, /Update visual baselines using test:vrt:update in the Dev Container/);
		}
	}
});

test('rejects the update command outside the configured Dev Container', () => {
	const runner = fileURLToPath(new URL('run.mjs', import.meta.url));
	const result = spawnSync(process.execPath, [runner, 'update'], {
		encoding: 'utf8',
		env: { ...process.env, ODS_VRT_DEVCONTAINER: '0' },
	});
	assert.notEqual(result.status, 0);
	assert.match(result.stderr, /Update visual baselines from the configured Dev Container/);
});
