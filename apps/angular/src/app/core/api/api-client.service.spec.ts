import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appConfig } from '../../app.config';
import { API_CONFIG, ApiClient } from './api-client.service';

afterEach(() => TestBed.resetTestingModule());

function respond() {
	return vi.fn(async (_request: Request) => Response.json({ items: [] }));
}

describe('ApiClient', () => {
	it('sends requests through the local fetch with the current language', async () => {
		const local = respond();
		TestBed.configureTestingModule({
			providers: [
				...appConfig.providers,
				{ provide: API_CONFIG, useValue: { mode: 'local', baseUrl: 'http://api.test/', fetch: local } },
			],
		});

		await TestBed.inject(ApiClient).client().GET('/categories');

		const request = local.mock.calls[0][0];
		expect(request.url).toMatch(/^http:\/\/api\.test\/categories/);
		expect(request.headers.get('X-Locale')).toBe('en');
	});

	it('resolves the http base URL against the document base', async () => {
		const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ items: [] }));
		TestBed.configureTestingModule({ providers: appConfig.providers });

		await TestBed.inject(ApiClient).client().GET('/categories');

		const request = spy.mock.calls[0][0] as Request;
		expect(request.url).toBe(`${new URL('.', document.baseURI).toString()}categories`);
		spy.mockRestore();
	});
});
