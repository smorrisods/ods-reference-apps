import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import { createApiClient } from '@ods-reference/api/client';
import type { components } from '@ods-reference/api';

type Locale = components['parameters']['Locale'];
type DonationRequest = components['schemas']['DonationRequest'];
type EndpointId = 'programs' | 'program' | 'categories' | 'locations' | 'notices' | 'donation-options' | 'donations';
type DiagnosticResult = {
	request: string;
	status: number | null;
	body: unknown;
	pending: boolean;
};

const endpointExamples: {
	id: EndpointId;
	method: 'GET' | 'POST';
	path: string;
	errorLabel: string;
}[] = [
	{ id: 'programs', method: 'GET', path: '/programs', errorLabel: 'Run 400 example' },
	{ id: 'program', method: 'GET', path: '/programs/{slug}', errorLabel: 'Run 404 example' },
	{ id: 'categories', method: 'GET', path: '/categories', errorLabel: 'Run 400 example' },
	{ id: 'locations', method: 'GET', path: '/locations', errorLabel: 'Run 400 example' },
	{ id: 'notices', method: 'GET', path: '/notices', errorLabel: 'Run 400 example' },
	{ id: 'donation-options', method: 'GET', path: '/donation-options', errorLabel: 'Run 400 example' },
	{ id: 'donations', method: 'POST', path: '/donations', errorLabel: 'Run decline example' },
];

function createDonation(cardNumber: string): DonationRequest {
	return {
		amount: 25,
		frequency: 'one-time',
		spendingPreference: 'general',
		howHeard: 'friend',
		contact: { firstName: 'Alex', email: 'alex@example.test' },
		payment: {
			nameOnCard: 'Alex Example',
			cardNumber,
			expiryMonth: 12,
			expiryYear: new Date().getFullYear() + 2,
			securityCode: '123',
		},
	};
}

@Component({
	selector: 'app-api-diagnostics',
	templateUrl: './api-diagnostics.html',
})
export class ApiDiagnostics implements OnChanges {
	@Input() locale: Locale = 'en';
	@Output() localeChange = new EventEmitter<Locale>();
	readonly endpoints = endpointExamples;
	readonly results = signal<Record<string, DiagnosticResult>>({});

	ngOnChanges(changes: SimpleChanges) {
		if (changes['locale']) this.runAll();
	}

	changeLocale(event: Event) {
		const value = (event.currentTarget as HTMLSelectElement).value;
		if (value === 'en' || value === 'fr') {
			this.localeChange.emit(value);
		}
	}

	runAll() {
		for (const { id } of endpointExamples) void this.run(id, 'success');
	}

	pretty(value: unknown) {
		return JSON.stringify(value, null, 2);
	}

	async run(endpoint: EndpointId, example: 'success' | 'error') {
		const locale = this.locale;
		const headerLocale =
			endpoint === 'donations' ? locale : example === 'error' && endpoint !== 'program' ? 'es' : locale;
		const path =
			endpoint === 'program'
				? `/programs/${example === 'success' ? 'sample-program' : 'not-a-program'}`
				: endpointExamples.find(({ id }) => id === endpoint)!.path;
		const body =
			endpoint === 'donations'
				? {
						amount: 25,
						frequency: 'one-time',
						spendingPreference: 'general',
						howHeard: 'friend',
						contact: { firstName: 'Alex', email: 'alex@example.test' },
						payment: '[REDACTED]',
					}
				: undefined;
		const query = endpoint === 'programs' ? { page: 1, pageSize: 5 } : undefined;
		const request = JSON.stringify(
			{
				method: endpoint === 'donations' ? 'POST' : 'GET',
				path,
				headers: { 'X-Locale': headerLocale },
				...(query === undefined ? {} : { query }),
				...(body === undefined ? {} : { body }),
			},
			null,
			2,
		);
		this.results.update((current) => ({
			...current,
			[endpoint]: { request, status: null, body: null, pending: true },
		}));

		try {
			const baseUrl = new URL('.', document.baseURI).toString().replace(/\/$/, '');
			const client = createApiClient({ baseUrl, locale });
			let response: Response;
			let resultBody: unknown;

			if (example === 'error' && endpoint !== 'program' && endpoint !== 'donations') {
				response = await fetch(`${baseUrl}${path}`, { headers: { 'X-Locale': 'es' } });
				resultBody = await response.json();
			} else if (endpoint === 'programs') {
				const result = await client.GET('/programs', { params: { query: { page: 1, pageSize: 5 } } });
				response = result.response;
				resultBody = result.error ?? result.data;
			} else if (endpoint === 'program') {
				const result = await client.GET('/programs/{slug}', {
					params: { path: { slug: example === 'success' ? 'sample-program' : 'not-a-program' } },
				});
				response = result.response;
				resultBody = result.error ?? result.data;
			} else if (endpoint === 'categories') {
				const result = await client.GET('/categories');
				response = result.response;
				resultBody = result.error ?? result.data;
			} else if (endpoint === 'locations') {
				const result = await client.GET('/locations');
				response = result.response;
				resultBody = result.error ?? result.data;
			} else if (endpoint === 'notices') {
				const result = await client.GET('/notices');
				response = result.response;
				resultBody = result.error ?? result.data;
			} else if (endpoint === 'donation-options') {
				const result = await client.GET('/donation-options');
				response = result.response;
				resultBody = result.error ?? result.data;
			} else {
				const donation = createDonation(example === 'success' ? '4242 4242 4242 4242' : '4000 0000 0000 0000');
				const result = await client.POST('/donations', { body: donation });
				response = result.response;
				resultBody = result.error ?? result.data;
			}

			this.results.update((current) => ({
				...current,
				[endpoint]: { request, status: response.status, body: resultBody, pending: false },
			}));
		} catch {
			this.results.update((current) => ({
				...current,
				[endpoint]: {
					request,
					status: null,
					body: { message: 'Network request failed.' },
					pending: false,
				},
			}));
		}
	}
}
