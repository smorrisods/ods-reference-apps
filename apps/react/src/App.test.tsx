import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import App from './App';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	server.resetHandlers();
	cleanup();
	document.documentElement.lang = 'en';
});
afterAll(() => server.close());

describe('program list', () => {
	it('renders programs returned by the API', async () => {
		render(<App />);

		expect(await screen.findByRole('heading', { name: 'Sample program' })).toBeTruthy();
		expect(screen.getByText('An illustrative program offered by the community centre.')).toBeTruthy();
	});

	it('uses the shared French page copy and locale-aware API response', async () => {
		render(<App />);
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
		render(<App />);

		const error = await screen.findByRole('alert');
		expect(error.textContent).toContain('Unable to load programs. Try again.');
	});
});
