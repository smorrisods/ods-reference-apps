import { cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import ProgramList from './program-list';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	server.resetHandlers();
	cleanup();
	vi.unstubAllEnvs();
});
afterAll(() => server.close());

describe('program list', () => {
	it('renders programs returned by the API', async () => {
		render(<ProgramList />);
		expect(await screen.findByRole('heading', { name: 'Sample program' })).toBeTruthy();
		expect(screen.getByText('An illustrative program offered by the community centre.')).toBeTruthy();
	});

	it('shows an error when the API request fails', async () => {
		server.use(http.get(/\/programs$/, () => HttpResponse.json({}, { status: 500 })));
		render(<ProgramList />);
		expect((await screen.findByRole('alert')).textContent).toContain('Unable to load programs. Try again.');
	});

	it('requests programs beneath the configured base path', async () => {
		vi.stubEnv('NEXT_PUBLIC_ODS_BASE_PATH', '/examples/nextjs');
		let requestPath = '';
		server.use(
			http.get(/\/programs$/, ({ request }) => {
				requestPath = new URL(request.url).pathname;
				return HttpResponse.json({ programs: [{ id: 'one', name: 'Example', description: 'Example program' }] });
			}),
		);
		render(<ProgramList />);
		expect(await screen.findByRole('heading', { name: 'Example' })).toBeTruthy();
		expect(requestPath).toBe('/examples/nextjs/programs');
	});
});
