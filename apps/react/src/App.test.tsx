import { cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import App from './App';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	server.resetHandlers();
	cleanup();
});
afterAll(() => server.close());

describe('programme list', () => {
	it('renders programmes returned by the API', async () => {
		render(<App />);

		expect(await screen.findByRole('heading', { name: 'Sample programme' })).toBeTruthy();
		expect(screen.getByText('An illustrative programme offered by the community centre.')).toBeTruthy();
	});

	it('shows an error when the API request fails', async () => {
		server.use(http.get(/\/programs$/, () => HttpResponse.json({}, { status: 500 })));
		render(<App />);

		const error = await screen.findByRole('alert');
		expect(error.textContent).toContain('Unable to load programmes. Try again.');
	});
});
