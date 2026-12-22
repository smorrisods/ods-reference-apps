import assert from 'node:assert/strict';
import { test } from 'node:test';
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
