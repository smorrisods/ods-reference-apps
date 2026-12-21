import { TestBed } from '@angular/core/testing';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import { TranslateService } from '@ngx-translate/core';
import { App } from './app';
import { appConfig } from './app.config';
import english from '../generated/i18n/en.json';
import french from '../generated/i18n/fr.json';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => TestBed.configureTestingModule({ providers: appConfig.providers }));
afterEach(() => {
	server.events.removeAllListeners('request:start');
	server.resetHandlers();
	TestBed.resetTestingModule();
	document.documentElement.lang = 'en';
});
afterAll(() => server.close());

describe('program list', () => {
	it('renders programs returned by the API', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			const element: HTMLElement = fixture.nativeElement;
			expect(element.querySelector('h2')?.textContent).toContain('Sample program');
			expect(element.textContent).toContain('An illustrative program offered by the community centre.');
			expect(element.querySelector('img')?.getAttribute('alt')).toBe(
				'Illustration of a green leaf growing in a community garden.',
			);
		});
	});

	it('keeps filters when a request fails and retries them', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.nativeElement.textContent).toContain('Sample program');
		});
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
			const input = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
			const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
			input.value = '2';
			input.dispatchEvent(new Event('input', { bubbles: true }));
			const sort = fixture.nativeElement.querySelector('main > label:last-of-type select') as HTMLSelectElement;
			sort.value = 'popular';
			sort.dispatchEvent(new Event('change', { bubbles: true }));
			form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
			fixture.detectChanges();
			expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('Loading programs');
			await vi.waitFor(() => expect(query).toBe('?q=2&sort=popular'));
			release();
			await vi.waitFor(() => {
				fixture.detectChanges();
				expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
			});
			expect(input.value).toBe('2');
			expect(sort.value).toBe('popular');
			server.resetHandlers();
			form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
			await vi.waitFor(() => {
				fixture.detectChanges();
				expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Sample program 2');
				expect(fixture.nativeElement.querySelectorAll('li')).toHaveLength(1);
			});
		} finally {
			release();
		}
	});

	it('ignores a stale sort response after a newer sort request', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.nativeElement.textContent).toContain('Sample program');
		});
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
			const sort = fixture.nativeElement.querySelector('main > label:last-of-type select') as HTMLSelectElement;
			sort.value = 'popular';
			sort.dispatchEvent(new Event('change', { bubbles: true }));
			fixture.detectChanges();
			sort.value = 'recommended';
			sort.dispatchEvent(new Event('change', { bubbles: true }));
			await vi.waitFor(() => {
				fixture.detectChanges();
				expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Latest result');
			});
			expect(firstSignal?.aborted).toBe(true);
			release();
			await staleParsed;
			await fixture.whenStable();
			fixture.detectChanges();
			expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Latest result');
			expect(fixture.nativeElement.textContent).not.toContain('Stale result');
		} finally {
			release();
			fetchSpy.mockRestore();
		}
	});

	it('shows the original empty state when no filters are applied', async () => {
		server.use(http.get(/\/programs$/, () => HttpResponse.json({ items: [], facets: { days: [], costs: [] } })));
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.nativeElement.textContent).toContain('No programs are available right now.');
		});
	});

	it('restores selected filters when returning from diagnostics', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.componentInstance.days().length).toBeGreaterThan(0);
		});
		fixture.componentInstance.day.set('wednesday');
		fixture.componentInstance.cost.set('free');
		fixture.componentInstance.applied.update((filters) => ({ ...filters, sort: 'popular' }));
		fixture.componentInstance.showApiDiagnostics();
		fixture.detectChanges();
		fixture.componentInstance.showProgramList();
		fixture.detectChanges();
		const selects = fixture.nativeElement.querySelectorAll('form select') as NodeListOf<HTMLSelectElement>;
		expect(selects[0].value).toBe('wednesday');
		expect(selects[1].value).toBe('free');
		expect((fixture.nativeElement.querySelector('main > label:last-of-type select') as HTMLSelectElement).value).toBe(
			'popular',
		);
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
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.nativeElement.textContent).toContain(
				'One-day session · January 15, 2027 · 9:00 a.m.–10:30 a.m. (Toronto time)',
			);
			expect(fixture.nativeElement.textContent).toContain(
				'Weekly session · Monday and Wednesday · January 11, 2027 – March 31, 2027 · 6:00 p.m. (Toronto time)',
			);
		});

		const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement | null;
		if (!select) throw new Error('Language selector was not rendered.');
		select.value = 'fr';
		select.dispatchEvent(new Event('change', { bubbles: true }));
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.nativeElement.textContent).toMatch(
				/Séance ponctuelle · 15 janvier 2027 · 0?9 h 00–10 h 30 \(heure de Toronto\)/,
			);
			expect(fixture.nativeElement.textContent).toContain(
				'Séance hebdomadaire · lundi et mercredi · 11 janvier 2027 – 31 mars 2027 · 18 h 00 (heure de Toronto)',
			);
		});
	});

	it('uses the shared French page copy and locale-aware API response', async () => {
		const requestLocales: (string | null)[] = [];
		server.events.on('request:start', ({ request }) => {
			if (new URL(request.url).pathname.endsWith('/programs')) {
				requestLocales.push(request.headers.get('X-Locale'));
			}
		});
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		const translations = fixture.debugElement.injector.get(TranslateService);
		expect(translations.getCurrentLang()).toBe('en');
		expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain(english.programs.title);
		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.nativeElement.textContent).toContain('Sample program');
		});

		const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement | null;
		if (!select) throw new Error('Language selector was not rendered.');
		select.value = 'fr';
		select.dispatchEvent(new Event('change', { bubbles: true }));
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			expect(fixture.nativeElement.textContent).toContain('Programme exemple');
		});
		expect(fixture.nativeElement.querySelector('img')?.getAttribute('alt')).toBe(
			'Illustration d’une feuille verte qui pousse dans un jardin communautaire.',
		);
		expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Programmes communautaires');
		expect(fixture.nativeElement.querySelector('nav')?.getAttribute('aria-label')).toBe(french.common.applicationViews);
		expect(translations.getCurrentLang()).toBe('fr');
		expect(document.documentElement.lang).toBe('fr');
		expect(requestLocales).toContain('fr');

		const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
		const diagnosticsButton = Array.from(buttons).find((button) =>
			button.textContent?.includes('Diagnostics de l’API'),
		);
		if (!diagnosticsButton) throw new Error('Diagnostics navigation was not rendered.');
		diagnosticsButton.click();
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
			expect(selects.length).toBe(2);
			expect(selects[1].value).toBe('fr');
			expect(fixture.nativeElement.textContent).toContain('"Programme exemple"');
		});

		const diagnosticsLocale: HTMLSelectElement = fixture.nativeElement.querySelectorAll('select')[1];
		diagnosticsLocale.value = 'en';
		diagnosticsLocale.dispatchEvent(new Event('change', { bubbles: true }));
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
			expect(selects[0].value).toBe('en');
			expect(selects[1].value).toBe('en');
			expect(fixture.nativeElement.textContent).toContain('"Sample program"');
		});
		expect(translations.getCurrentLang()).toBe('en');
		expect(document.documentElement.lang).toBe('en');
		expect(fixture.nativeElement.querySelector('nav')?.getAttribute('aria-label')).toBe(
			english.common.applicationViews,
		);
		expect(requestLocales.at(-1)).toBe('en');
	});

	it('shows an error when the API request fails', async () => {
		server.use(http.get(/\/programs$/, () => HttpResponse.json({}, { status: 500 })));
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			const element: HTMLElement = fixture.nativeElement;
			expect(element.querySelector('[role=alert]')?.textContent).toContain('Unable to load programs. Try again.');
		});
	});

	it('requests programs beneath the document base path', async () => {
		const existingBase = document.querySelector('base');
		const base = existingBase ?? document.head.appendChild(document.createElement('base'));
		const originalHref = base.getAttribute('href');
		base.setAttribute('href', '/examples/angular/');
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
		try {
			const fixture = TestBed.createComponent(App);
			fixture.detectChanges();
			await vi.waitFor(() => {
				fixture.detectChanges();
				expect(fixture.nativeElement.textContent).toContain('Example program');
			});
			expect(requestPath).toBe('/examples/angular/programs');
			const image = fixture.nativeElement.querySelector('img') as HTMLImageElement | null;
			if (!image) throw new Error('Shared content image was not rendered.');
			expect(new URL(image.src).pathname).toBe('/examples/angular/media/community-garden.svg');
		} finally {
			if (!existingBase) base.remove();
			else if (originalHref === null) base.removeAttribute('href');
			else base.setAttribute('href', originalHref);
		}
	});
});
