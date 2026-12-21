import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { createApiClient } from '@ods-reference/api/client';
import { LocaleService } from '../locale/locale.service';

// 'http' sends requests to the app's own origin, where the mock service worker answers them.
// 'local' routes them through the supplied fetch, so tests and tooling can answer them in-process.
export type ApiConfig = { mode: 'http'; baseUrl?: string } | { mode: 'local'; baseUrl: string; fetch: typeof fetch };

export const API_CONFIG = new InjectionToken<ApiConfig>('API_CONFIG', {
	providedIn: 'root',
	factory: () => ({ mode: 'http' }),
});

@Injectable({ providedIn: 'root' })
export class ApiClient {
	private readonly config = inject(API_CONFIG);
	private readonly document = inject(DOCUMENT);
	private readonly locale = inject(LocaleService);

	// Created per call so each request carries the language that is current at that moment.
	client() {
		return createApiClient({
			baseUrl: this.baseUrl(),
			locale: this.locale.current(),
			...(this.config.mode === 'local' ? { fetch: this.config.fetch } : {}),
		});
	}

	// Resolved against <base href>, so the API follows the app beneath any base path.
	private baseUrl() {
		const base = this.config.baseUrl ?? new URL('.', this.document.baseURI).toString();
		return base.replace(/\/$/, '');
	}
}
