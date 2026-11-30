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
});
