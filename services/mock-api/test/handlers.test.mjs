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
	assert.deepEqual(await response.json(), {
		programs: [
			{
				id: 'sample-program',
				name: 'Sample program',
				description: 'An illustrative program offered by the community centre.',
			},
			{
				id: 'sample-program-2',
				name: 'Sample program 2',
				description: 'A second example program offered by the community centre.',
			},
			{
				id: 'sample-program-3',
				name: 'Sample program 3',
				description: 'A third example program offered by the community centre.',
			},
		],
	});
});
