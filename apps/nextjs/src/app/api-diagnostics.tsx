'use client';

import { createApiClient } from '@ods-reference/api/client';
import type { components } from '@ods-reference/api';
import { useCallback, useEffect, useMemo, useState } from 'react';

type Locale = components['parameters']['Locale'];
type DonationRequest = components['schemas']['DonationRequest'];
type ApiDiagnosticsProps = { locale: Locale; onLocaleChange: (locale: Locale) => void };
type DiagnosticResult = {
	request: string;
	status: number | null;
	body: unknown;
	pending: boolean;
};

const endpointExamples = [
	{ id: 'programs', method: 'GET', path: '/programs', errorLabel: 'Run 400 example' },
	{ id: 'program', method: 'GET', path: '/programs/{slug}', errorLabel: 'Run 404 example' },
	{ id: 'categories', method: 'GET', path: '/categories', errorLabel: 'Run 400 example' },
	{ id: 'locations', method: 'GET', path: '/locations', errorLabel: 'Run 400 example' },
	{ id: 'notices', method: 'GET', path: '/notices', errorLabel: 'Run 400 example' },
	{ id: 'donation-options', method: 'GET', path: '/donation-options', errorLabel: 'Run 400 example' },
	{ id: 'donations', method: 'POST', path: '/donations', errorLabel: 'Run decline example' },
] as const;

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

function requestPreview(method: string, path: string, locale: string, body?: unknown, query?: unknown) {
	return JSON.stringify(
		{
			method,
			path,
			headers: { 'X-Locale': locale },
			...(query === undefined ? {} : { query }),
			...(body === undefined ? {} : { body }),
		},
		null,
		2,
	);
}

export default function ApiDiagnostics({ locale, onLocaleChange }: ApiDiagnosticsProps) {
	const apiBaseUrl = useMemo(() => {
		if (typeof window === 'undefined') return '';
		const basePath = process.env.NEXT_PUBLIC_ODS_BASE_PATH ?? '/';
		return new URL(basePath.endsWith('/') ? basePath : `${basePath}/`, window.location.origin)
			.toString()
			.replace(/\/$/, '');
	}, []);
	const client = useMemo(() => createApiClient({ baseUrl: apiBaseUrl, locale }), [apiBaseUrl, locale]);
	const [results, setResults] = useState<Record<string, DiagnosticResult>>({});

	const run = useCallback(
		async (endpoint: (typeof endpointExamples)[number]['id'], example: 'success' | 'error') => {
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
			const request = requestPreview(endpoint === 'donations' ? 'POST' : 'GET', path, headerLocale, body, query);
			setResults((current) => ({ ...current, [endpoint]: { request, status: null, body: null, pending: true } }));

			try {
				let response: Response;
				let resultBody: unknown;

				if (example === 'error' && endpoint !== 'program' && endpoint !== 'donations') {
					response = await fetch(`${apiBaseUrl}${path}`, { headers: { 'X-Locale': 'es' } });
					resultBody = await response.json();
				} else if (endpoint === 'programs') {
					const result = await client.GET('/programs', {
						params: { query: { page: 1, pageSize: 5 } },
					});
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

				setResults((current) => ({
					...current,
					[endpoint]: { request, status: response.status, body: resultBody, pending: false },
				}));
			} catch {
				setResults((current) => ({
					...current,
					[endpoint]: {
						request,
						status: null,
						body: { message: 'Network request failed.' },
						pending: false,
					},
				}));
			}
		},
		[apiBaseUrl, client, locale],
	);

	const runAll = useCallback(() => {
		for (const { id } of endpointExamples) void run(id, 'success');
	}, [run]);

	useEffect(() => {
		runAll();
	}, [runAll]);

	return (
		<section className="api-diagnostics" aria-labelledby="api-diagnostics-title">
			<header className="api-diagnostics__header">
				<div>
					<h1 id="api-diagnostics-title">API diagnostics</h1>
					<p>
						Mock responses cover the contract examples only. Program data and filtering use the shared provisional
						content.
					</p>
					<p>
						Donations are simulated with the documented fictional test cards. Payment details are redacted here and are
						never stored or logged.
					</p>
				</div>
				<label className="api-diagnostics__locale">
					Response locale
					<select
						value={locale}
						onChange={(event) => {
							if (event.currentTarget.value === 'en' || event.currentTarget.value === 'fr') {
								onLocaleChange(event.currentTarget.value);
							}
						}}
					>
						<option value="en">English (en)</option>
						<option value="fr">French (fr)</option>
					</select>
				</label>
				<button type="button" onClick={runAll}>
					Run all success examples
				</button>
			</header>

			<div className="api-diagnostics__endpoints">
				{endpointExamples.map(({ id, method, path, errorLabel }) => {
					const result = results[id];
					return (
						<section className="api-diagnostics__endpoint" key={id} aria-labelledby={`endpoint-${id}`}>
							<header className="api-diagnostics__endpoint-header">
								<h2 id={`endpoint-${id}`}>
									{method} {path}
								</h2>
								<div className="api-diagnostics__actions">
									<button type="button" disabled={result?.pending} onClick={() => void run(id, 'success')}>
										Run success example
									</button>
									<button type="button" disabled={result?.pending} onClick={() => void run(id, 'error')}>
										{errorLabel}
									</button>
								</div>
							</header>
							{result?.pending && <p role="status">Request in progress...</p>}
							{result && !result.pending && (
								<>
									<p className="api-diagnostics__status" role="status">
										{result.status === null ? 'No HTTP response' : `HTTP ${result.status}`}
									</p>
									<div className="api-diagnostics__exchange">
										<div>
											<h3>Request</h3>
											<pre>{result.request}</pre>
										</div>
										<div>
											<h3>Response</h3>
											<pre>{JSON.stringify(result.body, null, 2)}</pre>
										</div>
									</div>
								</>
							)}
						</section>
					);
				})}
			</div>
		</section>
	);
}
