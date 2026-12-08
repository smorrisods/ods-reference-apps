import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { createMockServer } from '../dist/testing.js';

const server = createMockServer();

before(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
after(() => server.close());

test('GET /programs returns the contract-shaped sample programs', async () => {
	const response = await fetch('http://localhost/programs');

	assert.equal(response.status, 200);
	assert.equal(response.headers.get('vary'), 'X-Locale');
	const result = await response.json();
	assert.equal(result.total, 3);
	assert.deepEqual(
		result.items.map(({ id }) => id),
		['sample-program', 'sample-program-2', 'sample-program-3'],
	);
	assert.equal(result.items[0].summary, 'An illustrative program offered by the community centre.');
	assert.equal(result.items[0].cost, 0);
	assert.equal(Object.hasOwn(result.items[0], 'costCad'), false);
	assert.deepEqual(result.facets, {
		categories: [{ value: 'community', label: 'Community activities', count: 3 }],
		audiences: [{ value: 'all-ages', label: 'All ages', count: 3 }],
		days: [],
		locations: [{ value: 'main-centre', label: 'Trillium Community Centre', count: 3 }],
		costs: [{ value: 'free', label: 'Free', count: 3 }],
		availability: [{ value: 'registration-open', label: 'Registration open', count: 3 }],
	});
});

test('GET routes return localised contract examples and reject unsupported locales', async () => {
	const paths = ['/categories', '/locations', '/notices', '/donation-options'];
	for (const path of paths) {
		const response = await fetch(`http://localhost${path}`, { headers: { 'X-Locale': 'fr' } });
		assert.equal(response.status, 200, path);
		assert.equal(response.headers.get('vary'), 'X-Locale', path);
		const result = await response.json();
		assert.ok(Object.keys(result).length > 0, path);
		if (path === '/donation-options') {
			assert.deepEqual(result.amountPresets, [10, 25, 50]);
			assert.equal(Object.hasOwn(result, 'amountPresetsCad'), false);
		}
	}

	const program = await fetch('http://localhost/programs/programme-exemple', {
		headers: { 'X-Locale': 'fr' },
	});
	assert.equal(program.status, 200);
	assert.equal((await program.json()).name, 'Programme exemple');

	for (const path of ['/programs', '/categories', '/locations', '/notices', '/donation-options']) {
		const response = await fetch(`http://localhost${path}`, { headers: { 'X-Locale': 'es' } });
		assert.equal(response.status, 400, path);
		const body = await response.json();
		assert.equal(body.status, 400);
		assert.match(body.detail, /X-Locale/);
	}

	const missingProgram = await fetch('http://localhost/programs/not-a-program');
	assert.equal(missingProgram.status, 404);
	assert.equal((await missingProgram.json()).status, 404);
});

function donation(cardNumber) {
	return {
		amount: 27,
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

test('POST /donations simulates success and decline without echoing payment data', async () => {
	const accepted = await fetch('http://localhost/donations', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(donation('4242 4242 4242 4242')),
	});
	assert.equal(accepted.status, 201);
	const confirmation = await accepted.json();
	assert.match(confirmation.confirmationNumber, /^DEMO-/);
	assert.ok(confirmation.date);

	const declined = await fetch('http://localhost/donations', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(donation('4000 0000 0000 0000')),
	});
	assert.equal(declined.status, 400);
	const responseText = JSON.stringify(await declined.json());
	assert.match(responseText, /payment_declined/);
	for (const value of ['4000 0000 0000 0000', 'Alex Example', '123']) {
		assert.equal(responseText.includes(value), false);
	}
});

test('POST /donations reports field errors without echoing submitted values', async () => {
	const invalid = donation('4242 4242 4242 4242');
	invalid.payment.expiryYear = 2000;
	const response = await fetch('http://localhost/donations', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(invalid),
	});
	assert.equal(response.status, 400);
	const text = JSON.stringify(await response.json());
	assert.match(text, /payment\.expiryYear/);
	assert.match(text, /expired/);
	for (const value of ['4242 4242 4242 4242', 'Alex Example', '123']) {
		assert.equal(text.includes(value), false);
	}

	const malformed = await fetch('http://localhost/donations', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: '{"payment":',
	});
	assert.equal(malformed.status, 400);
	assert.match(JSON.stringify(await malformed.json()), /invalid_format/);

	const unsupportedLocale = await fetch('http://localhost/donations', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'X-Locale': 'es' },
		body: JSON.stringify(donation('4242 4242 4242 4242')),
	});
	assert.equal(unsupportedLocale.status, 400);
	const localeError = JSON.stringify(await unsupportedLocale.json());
	assert.match(localeError, /X-Locale/);
	assert.match(localeError, /invalid_choice/);
	assert.equal(localeError.includes('4242 4242 4242 4242'), false);
});

test('POST /donations validates the amount field as positive whole dollars', async () => {
	for (const [amount, code] of [
		[undefined, 'required'],
		[0, 'invalid_value'],
		[1.5, 'invalid_value'],
	]) {
		const response = await fetch('http://localhost/donations', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ...donation('4242 4242 4242 4242'), amount }),
		});
		assert.equal(response.status, 400);
		const { errors } = await response.json();
		assert.deepEqual(errors, [{ field: 'amount', code }]);
	}
});
