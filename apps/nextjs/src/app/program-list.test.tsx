import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import ProgramList from './program-list';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	server.resetHandlers();
	cleanup();
	vi.unstubAllEnvs();
	document.documentElement.lang = 'en';
});
afterAll(() => server.close());

describe('program list', () => {
	it('renders programs returned by the API', async () => {
		render(<ProgramList />);
		expect(await screen.findByRole('heading', { name: 'Sample program' })).toBeTruthy();
		expect(screen.getByText('An illustrative program offered by the community centre.')).toBeTruthy();
	});

	it('uses the shared French page copy and locale-aware API response', async () => {
		render(<ProgramList />);
		await screen.findByRole('heading', { name: 'Sample program' });

		fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'fr' } });

		expect(await screen.findByRole('heading', { name: 'Programme exemple' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Programmes communautaires' })).toBeTruthy();
		expect(screen.getByText('Actualiser les programmes')).toBeTruthy();
		expect(document.documentElement.lang).toBe('fr');

		fireEvent.click(screen.getByRole('button', { name: 'Diagnostics de l’API' }));
		const diagnosticsLocale = await screen.findByLabelText('Response locale');
		expect((diagnosticsLocale as HTMLSelectElement).value).toBe('fr');
		expect((await screen.findAllByText(/Programme exemple/)).length).toBeGreaterThan(0);

		fireEvent.change(diagnosticsLocale, { target: { value: 'en' } });
		expect((screen.getByLabelText('Language') as HTMLSelectElement).value).toBe('en');
		expect((await screen.findAllByText(/Sample program/)).length).toBeGreaterThan(0);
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
				return HttpResponse.json({ items: [{ id: 'one', name: 'Example', summary: 'Example program' }] });
			}),
		);
		render(<ProgramList />);
		expect(await screen.findByRole('heading', { name: 'Example' })).toBeTruthy();
		expect(requestPath).toBe('/examples/nextjs/programs');
	});
});
