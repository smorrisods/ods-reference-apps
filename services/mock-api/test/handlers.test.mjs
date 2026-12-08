import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { createMockServer } from '../dist/testing.js';

const server = createMockServer();

before(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
after(() => server.close());

test('GET /programs returns the contract-shaped sample programs', async () => {
	const response = await fetch('http://localhost/programs');

	assert.equal(response.status, 200);
	const result = await response.json();
	assert.equal(result.total, 3);
	assert.deepEqual(
		result.items.map(({ id }) => id),
		['sample-program', 'sample-program-2', 'sample-program-3'],
	);
	assert.equal(result.items[0].summary, 'An illustrative program offered by the community centre.');
	assert.equal(result.items[0].cost, 0);
	assert.equal(Object.hasOwn(result.items[0], 'costCad'), false);
	assert.deepEqual(result.facets, {
		categories: [],
		audiences: [],
		days: [],
		locations: [],
		costs: [],
		availability: [],
	});
});
