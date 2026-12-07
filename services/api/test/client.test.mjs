import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApiClient } from '../dist/client.js';

test('uses the supplied base URL and fetch implementation', async () => {
	let request;
	const client = createApiClient({
		baseUrl: 'https://example.test/api',
		fetch: async (input) => {
			request = input;
			return Response.json({
				items: [],
				total: 0,
				facets: { categories: [], audiences: [], days: [], locations: [], costs: [], availability: [] },
			});
		},
	});

	const result = await client.GET('/programs', { params: { query: { page: 2 } } });
	assert.equal(request.url, 'https://example.test/api/programs?page=2');
	assert.equal(request.method, 'GET');
	assert.equal(request.headers.get('X-Locale'), 'en');
	assert.deepEqual(result.data, {
		items: [],
		total: 0,
		facets: { categories: [], audiences: [], days: [], locations: [], costs: [], availability: [] },
	});
});

test('preserves error responses and network failures', async () => {
	const errorClient = createApiClient({
		baseUrl: 'https://example.test',
		fetch: async () => Response.json({ type: 'about:blank', title: 'Bad request', status: 400 }, { status: 400 }),
	});
	const result = await errorClient.GET('/programs');
	assert.equal(result.response.status, 400);
	assert.equal(result.error.title, 'Bad request');

	const failingClient = createApiClient({
		baseUrl: 'https://example.test',
		fetch: async () => {
			throw new Error('network failure');
		},
	});
	await assert.rejects(failingClient.GET('/programs'), /network failure/);
});

test('serializes a donation and exposes problem responses', async () => {
	let sent;
	const client = createApiClient({
		baseUrl: 'https://example.test/api',
		locale: 'fr',
		fetch: async (request) => {
			sent = { method: request.method, locale: request.headers.get('X-Locale'), body: await request.json() };
			return Response.json(
				{
					type: 'about:blank',
					title: 'Declined',
					status: 400,
					errors: [{ field: 'payment.cardNumber', code: 'payment_declined' }],
				},
				{ status: 400, headers: { 'Content-Type': 'application/problem+json' } },
			);
		},
	});
	const body = {
		amountCad: 25,
		frequency: 'one-time',
		spendingPreference: 'general',
		contact: { firstName: 'Example', email: 'example@example.test' },
		payment: {
			nameOnCard: 'Example',
			cardNumber: '4000 0000 0000 0000',
			expiryMonth: 12,
			expiryYear: 2099,
			securityCode: '123',
		},
	};
	const result = await client.POST('/donations', { body });
	assert.deepEqual(sent, { method: 'POST', locale: 'fr', body });
	assert.deepEqual(result.error.errors, [{ field: 'payment.cardNumber', code: 'payment_declined' }]);
});

test('configured locale is sent on every request', async () => {
	const requests = [];
	const client = createApiClient({
		baseUrl: 'https://example.test',
		locale: 'fr',
		fetch: async (request) => {
			requests.push({ url: request.url, locale: request.headers.get('X-Locale') });
			return Response.json({});
		},
	});
	await client.GET('/programs', { params: { header: { 'X-Locale': 'en' } } });
	await client.GET('/programs/{slug}', { params: { path: { slug: 'english-slug' } } });
	assert.deepEqual(requests, [
		{ url: 'https://example.test/programs', locale: 'fr' },
		{ url: 'https://example.test/programs/english-slug', locale: 'fr' },
	]);
});

test('default locale is sent on donation requests', async () => {
	let locale;
	const client = createApiClient({
		baseUrl: 'https://example.test',
		fetch: async (request) => {
			locale = request.headers.get('X-Locale');
			return Response.json({ confirmationNumber: 'example', date: '2099-01-01T00:00:00Z' }, { status: 201 });
		},
	});
	await client.POST('/donations', {
		body: {
			amountCad: 25,
			frequency: 'one-time',
			spendingPreference: 'general',
			contact: { firstName: 'Example', email: 'example@example.test' },
			payment: {
				nameOnCard: 'Example',
				cardNumber: '4242 4242 4242 4242',
				expiryMonth: 12,
				expiryYear: 2099,
				securityCode: '123',
			},
		},
	});
	assert.equal(locale, 'en');
});
