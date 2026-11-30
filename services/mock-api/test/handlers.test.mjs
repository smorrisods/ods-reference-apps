import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { createMockServer } from '../dist/testing.js';

const server = createMockServer();

before(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
after(() => server.close());

test('GET /programs returns the contract-shaped sample programmes', async () => {
	const response = await fetch('http://localhost/programs');

	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		programs: [
			{
				id: 'sample-programme',
				name: 'Sample programme',
				description: 'An illustrative programme offered by the community centre.',
			},
			{
				id: 'sample-programme-2',
				name: 'Sample programme 2',
				description: 'A second example programme offered by the community centre.',
			},
			{
				id: 'sample-programme-3',
				name: 'Sample programme 3',
				description: 'A third example programme offered by the community centre.',
			},
		],
	});
});
