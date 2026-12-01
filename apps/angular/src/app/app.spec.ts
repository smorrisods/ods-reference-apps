import { TestBed } from '@angular/core/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMockServer, HttpResponse, http } from '@ods-reference/mock-api/testing';
import { App } from './app';

const server = createMockServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	server.resetHandlers();
	TestBed.resetTestingModule();
});
afterAll(() => server.close());

describe('programme list', () => {
	it('renders programmes returned by the API', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			const element: HTMLElement = fixture.nativeElement;
			expect(element.querySelector('h2')?.textContent).toContain('Sample programme');
			expect(element.textContent).toContain('An illustrative programme offered by the community centre.');
		});
	});

	it('shows an error when the API request fails', async () => {
		server.use(http.get(/\/programs$/, () => HttpResponse.json({}, { status: 500 })));
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();

		await vi.waitFor(() => {
			fixture.detectChanges();
			const element: HTMLElement = fixture.nativeElement;
			expect(element.querySelector('[role=alert]')?.textContent).toContain('Unable to load programmes. Try again.');
		});
	});

	it('requests programmes beneath the document base path', async () => {
		const existingBase = document.querySelector('base');
		const base = existingBase ?? document.head.appendChild(document.createElement('base'));
		const originalHref = base.getAttribute('href');
		base.setAttribute('href', '/examples/angular/');
		let requestPath = '';
		server.use(
			http.get(/\/programs$/, ({ request }) => {
				requestPath = new URL(request.url).pathname;
				return HttpResponse.json({ programs: [{ id: 'one', name: 'Example', description: 'Example programme' }] });
			}),
		);
		try {
			const fixture = TestBed.createComponent(App);
			fixture.detectChanges();
			await vi.waitFor(() => {
				fixture.detectChanges();
				expect(fixture.nativeElement.textContent).toContain('Example programme');
			});
			expect(requestPath).toBe('/examples/angular/programs');
		} finally {
			if (!existingBase) base.remove();
			else if (originalHref === null) base.removeAttribute('href');
			else base.setAttribute('href', originalHref);
		}
	});
});
