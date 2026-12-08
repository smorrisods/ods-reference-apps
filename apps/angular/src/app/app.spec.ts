import { TestBed } from '@angular/core/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import { App } from './app';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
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
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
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
		expect(document.documentElement.lang).toBe('fr');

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
