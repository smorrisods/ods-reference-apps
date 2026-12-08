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
		expect(
			new URL(
				(
					screen.getByRole('img', {
						name: 'Illustration of a green leaf growing in a community garden.',
					}) as HTMLImageElement
				).src,
			).pathname,
		).toBe('/media/community-garden.svg');
	});

	it('displays single-day and weekly schedule dates and times in the selected locale', async () => {
		server.use(
			http.get(/\/programs$/, ({ request }) => {
				const locale = request.headers.get('X-Locale');
				return HttpResponse.json({
					items: [
						{
							id: 'sample-program',
							name: locale === 'fr' ? 'Programme exemple' : 'Sample program',
							summary: 'An illustrative program offered by the community centre.',
							schedules: [
								{
									type: 'single-day',
									date: '2027-01-15',
									startTime: '09:00',
									endTime: '10:30',
									timeZone: 'America/Toronto',
									description: locale === 'fr' ? 'Séance ponctuelle' : 'One-day session',
								},
								{
									type: 'weekly',
									days: ['monday', 'wednesday'],
									startDate: '2027-01-11',
									endDate: '2027-03-31',
									startTime: '18:00',
									timeZone: 'America/Toronto',
									description: locale === 'fr' ? 'Séance hebdomadaire' : 'Weekly session',
								},
							],
						},
					],
				});
			}),
		);
		render(<App />);

		expect(
			await screen.findByText('One-day session · January 15, 2027 · 9:00 a.m.–10:30 a.m. (Toronto time)'),
		).toBeTruthy();
		expect(
			screen.getByText(
				'Weekly session · Monday and Wednesday · January 11, 2027 – March 31, 2027 · 6:00 p.m. (Toronto time)',
			),
		).toBeTruthy();

		fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'fr' } });

		expect(
			await screen.findByText(/^Séance ponctuelle · 15 janvier 2027 · 0?9 h 00–10 h 30 \(heure de Toronto\)$/),
		).toBeTruthy();
		expect(
			screen.getByText(
				'Séance hebdomadaire · lundi et mercredi · 11 janvier 2027 – 31 mars 2027 · 18 h 00 (heure de Toronto)',
			),
		).toBeTruthy();
	});

	it('uses the shared French page copy and locale-aware API response', async () => {
		render(<App />);
		await screen.findByRole('heading', { name: 'Sample program' });

		fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'fr' } });

		expect(await screen.findByRole('heading', { name: 'Programme exemple' })).toBeTruthy();
		expect(
			screen.getByRole('img', { name: 'Illustration d’une feuille verte qui pousse dans un jardin communautaire.' }),
		).toBeTruthy();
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
