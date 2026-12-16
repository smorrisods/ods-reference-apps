import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import { renderToString } from 'react-dom/server';
import ProgramList from './program-list';
import english from '../generated/i18n/en.json';
import french from '../generated/i18n/fr.json';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	server.events.removeAllListeners('request:start');
	server.resetHandlers();
	cleanup();
	vi.unstubAllEnvs();
	document.documentElement.lang = 'en';
});
afterAll(() => server.close());

describe('program list', () => {
	it('renders bundled English copy synchronously on the initial render', () => {
		const html = renderToString(<ProgramList />);
		expect(html).toContain(english.programs.title);
		expect(html).toContain(english.common.language);
		expect(html).toContain(english.programs.loading);
		expect(html).not.toContain('programs.title');
	});

	it('renders programs returned by the API', async () => {
		render(<ProgramList />);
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

	it('keeps filters when a request fails and retries them', async () => {
		render(<ProgramList />);
		await screen.findByRole('heading', { name: 'Sample program' });
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let query = '';
		server.use(
			http.get(/\/programs$/, async ({ request }) => {
				query = new URL(request.url).search;
				await gate;
				return HttpResponse.json({}, { status: 500 });
			}),
		);
		try {
			fireEvent.change(screen.getByLabelText('Search programs'), { target: { value: '2' } });
			fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'popular' } });
			fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
			expect(screen.getByRole('status').textContent).toContain('Loading programs');
			await waitFor(() => expect(query).toBe('?q=2&sort=popular'));
			release();
			expect(await screen.findByRole('alert')).toBeTruthy();
			expect((screen.getByLabelText('Search programs') as HTMLInputElement).value).toBe('2');
			expect((screen.getByLabelText('Sort by') as HTMLSelectElement).value).toBe('popular');
			server.resetHandlers();
			fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
			expect(await screen.findByRole('heading', { name: /^Sample program 2$/ })).toBeTruthy();
			expect(screen.queryByRole('heading', { name: /^Sample program$/ })).toBeNull();
		} finally {
			release();
		}
	});

	it('ignores a stale sort response after a newer sort request', async () => {
		render(<ProgramList />);
		await screen.findByRole('heading', { name: 'Sample program' });
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let parsed = () => {};
		const staleParsed = new Promise<void>((resolve) => {
			parsed = resolve;
		});
		let firstSignal: AbortSignal | null | undefined;
		let calls = 0;
		const response = (name: string) =>
			new Response(
				JSON.stringify({ items: [{ id: name, name, summary: '', schedules: [] }], facets: { days: [], costs: [] } }),
			);
		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, options) => {
			calls++;
			if (calls === 1) {
				firstSignal = options?.signal;
				await gate;
				const stale = response('Stale result');
				const json = stale.json.bind(stale);
				vi.spyOn(stale, 'json').mockImplementation(async () => {
					const body = await json();
					parsed();
					return body;
				});
				return stale;
			}
			return response('Latest result');
		});
		try {
			fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'popular' } });
			fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'recommended' } });
			expect(await screen.findByRole('heading', { name: 'Latest result' })).toBeTruthy();
			expect(firstSignal?.aborted).toBe(true);
			await act(async () => {
				release();
				await staleParsed;
			});
			expect(screen.getByRole('heading', { name: 'Latest result' })).toBeTruthy();
			expect(screen.queryByRole('heading', { name: 'Stale result' })).toBeNull();
		} finally {
			release();
			fetchSpy.mockRestore();
		}
	});

	it('shows the original empty state when no filters are applied', async () => {
		server.use(http.get(/\/programs$/, () => HttpResponse.json({ items: [], facets: { days: [], costs: [] } })));
		render(<ProgramList />);
		expect(await screen.findByText('No programs are available right now.')).toBeTruthy();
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
					facets: { days: [], costs: [] },
				});
			}),
		);
		render(<ProgramList />);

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
		const requestLocales: (string | null)[] = [];
		server.events.on('request:start', ({ request }) => {
			if (new URL(request.url).pathname.endsWith('/programs')) {
				requestLocales.push(request.headers.get('X-Locale'));
			}
		});
		render(<ProgramList />);
		await screen.findByRole('heading', { name: 'Sample program' });
		expect(screen.getByRole('heading', { name: english.programs.title })).toBeTruthy();
		expect(document.documentElement.lang).toBe('en');

		fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'fr' } });

		expect(await screen.findByRole('heading', { name: 'Programme exemple' })).toBeTruthy();
		expect(
			screen.getByRole('img', { name: 'Illustration d’une feuille verte qui pousse dans un jardin communautaire.' }),
		).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Programmes communautaires' })).toBeTruthy();
		expect(screen.getByRole('navigation', { name: french.common.applicationViews })).toBeTruthy();
		expect(screen.getByText('Actualiser les programmes')).toBeTruthy();
		expect(document.documentElement.lang).toBe('fr');
		expect(requestLocales).toContain('fr');

		fireEvent.click(screen.getByRole('button', { name: 'Diagnostics de l’API' }));
		const diagnosticsLocale = await screen.findByLabelText('Response locale');
		expect((diagnosticsLocale as HTMLSelectElement).value).toBe('fr');
		expect((await screen.findAllByText(/Programme exemple/)).length).toBeGreaterThan(0);

		fireEvent.change(diagnosticsLocale, { target: { value: 'en' } });
		expect((screen.getByLabelText('Language') as HTMLSelectElement).value).toBe('en');
		expect((await screen.findAllByText(/Sample program/)).length).toBeGreaterThan(0);
		expect(screen.getByRole('navigation', { name: english.common.applicationViews })).toBeTruthy();
		expect(document.documentElement.lang).toBe('en');
		await waitFor(() => expect(requestLocales.at(-1)).toBe('en'));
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
				return HttpResponse.json({
					items: [{ id: 'sample-program', name: 'Example', summary: 'Example program', schedules: [] }],
					facets: { days: [], costs: [] },
				});
			}),
		);
		render(<ProgramList />);
		expect(await screen.findByRole('heading', { name: 'Example' })).toBeTruthy();
		expect(requestPath).toBe('/examples/nextjs/programs');
		expect(
			new URL(
				(
					screen.getByRole('img', {
						name: 'Illustration of a green leaf growing in a community garden.',
					}) as HTMLImageElement
				).src,
			).pathname,
		).toBe('/examples/nextjs/media/community-garden.svg');
	});
});
