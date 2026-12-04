import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getBase, getTarget } from './targets.mjs';

test('selects each supported app and its root and subpath', () => {
	for (const name of ['react', 'nextjs', 'angular']) {
		const target = getTarget(name, '4900');
		assert.equal(target.name, name);
		assert.equal(target.port, 4900);
		assert.equal(getBase(name, 'root'), '/');
		assert.equal(getBase(name, 'subpath'), `/examples/${name}/`);
	}
});

test('rejects unknown targets, profiles and invalid ports', () => {
	assert.throws(() => getTarget('unknown'), /app target/);
	assert.throws(() => getBase('react', 'unknown'), /build profile/);
	for (const port of ['', '0', '65536', '1.5', '-1', '123x']) {
		assert.throws(() => getTarget('react', port), /ODS_E2E_PORT/);
	}
});
