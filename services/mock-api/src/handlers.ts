import { HttpResponse, http } from 'msw';
import type { components } from '@ods-reference/api';

type Locale = components['parameters']['Locale'];
type Program = components['schemas']['Program'];
type FieldError = components['schemas']['FieldError'];

const donationOptions: Record<Locale, components['schemas']['DonationOptions']> = {
	en: {
		amountPresets: [10, 25, 50],
		frequencies: [
			{ value: 'one-time', label: 'One-time' },
			{ value: 'monthly', label: 'Monthly' },
		],
		spendingPreferences: [
			{ value: 'general', label: 'Where it is needed most' },
			{ value: 'programs', label: 'Community programs' },
			{ value: 'facilities', label: 'Centre facilities' },
		],
		howHeard: [
			{ value: 'friend', label: 'Friend or family' },
			{ value: 'website', label: 'Community centre website' },
		],
	},
	fr: {
		amountPresets: [10, 25, 50],
		frequencies: [
			{ value: 'one-time', label: 'Un seul don' },
			{ value: 'monthly', label: 'Mensuel' },
		],
		spendingPreferences: [
			{ value: 'general', label: 'Là où le besoin est le plus grand' },
			{ value: 'programs', label: 'Programmes communautaires' },
			{ value: 'facilities', label: 'Installations du centre' },
		],
		howHeard: [
			{ value: 'friend', label: 'Ami ou membre de la famille' },
			{ value: 'website', label: 'Site Web du centre communautaire' },
		],
	},
};

function getPrograms(locale: Locale): Program[] {
	const names =
		locale === 'en'
			? ['Sample program', 'Sample program 2', 'Sample program 3']
			: ['Programme exemple', 'Programme exemple 2', 'Programme exemple 3'];
	const summaries =
		locale === 'en'
			? [
					'An illustrative program offered by the community centre.',
					'A second example program offered by the community centre.',
					'A third example program offered by the community centre.',
				]
			: [
					'Un programme fictif offert par le centre communautaire.',
					'Un deuxième programme exemple offert par le centre communautaire.',
					'Un troisième programme exemple offert par le centre communautaire.',
				];

	return names.map((name, index) => {
		const number = index + 1;
		const id = number === 1 ? 'sample-program' : `sample-program-${number}`;
		return {
			id,
			name,
			slugs: {
				en: id,
				fr: number === 1 ? 'programme-exemple' : `programme-exemple-${number}`,
			},
			summary: summaries[index],
			categoryId: 'community',
			audience: ['all-ages'],
			schedules: [],
			locationId: 'main-centre',
			availability: 'registration-open',
			spacesRemaining: 8,
			cost: 0,
			details: [],
			recommendedRank: number,
			popularRank: number,
			featured: number === 1,
		};
	});
}

function getCategories(locale: Locale): components['schemas']['Category'][] {
	return [
		{
			id: 'community',
			name: locale === 'en' ? 'Community activities' : 'Activités communautaires',
			showOnHome: true,
		},
	];
}

function getLocations(locale: Locale): components['schemas']['Location'][] {
	return [
		{
			id: 'main-centre',
			name: locale === 'en' ? 'Trillium Community Centre' : 'Centre communautaire Trillium',
			address: locale === 'en' ? '100 Example Street, Toronto, ON' : '100, rue Exemple, Toronto (Ontario)',
			accessibility:
				locale === 'en'
					? 'Step-free entrance and accessible washrooms.'
					: 'Entrée sans marches et toilettes accessibles.',
		},
	];
}

function getNotices(locale: Locale): components['schemas']['Notice'][] {
	return [
		{
			id: 'sample-notice',
			severity: 'information',
			title: locale === 'en' ? 'Welcome to the community centre' : 'Bienvenue au centre communautaire',
			content:
				locale === 'en'
					? 'This is a fictional notice for the API diagnostics demo.'
					: 'Cet avis fictif est présenté dans la démonstration de diagnostic de l’API.',
		},
	];
}

function withLocaleVary(body: Record<string, unknown>) {
	return HttpResponse.json(body, { headers: { Vary: 'X-Locale' } });
}

function readLocale(request: Request): Locale | undefined {
	const locale = request.headers.get('X-Locale') ?? 'en';
	return locale === 'en' || locale === 'fr' ? locale : undefined;
}

function problemResponse(status: number, title: string, detail: string) {
	return HttpResponse.json(
		{ type: 'about:blank', title, status, detail },
		{ status, headers: { 'Content-Type': 'application/problem+json' } },
	);
}

function donationProblem(errors: FieldError[], locale: Locale) {
	return HttpResponse.json(
		{
			type: 'about:blank',
			title: locale === 'en' ? 'Invalid donation' : 'Don non valide',
			status: 400,
			detail:
				locale === 'en'
					? 'Correct the highlighted fields and try again.'
					: 'Corrigez les champs indiqués, puis réessayez.',
			errors,
		},
		{ status: 400, headers: { 'Content-Type': 'application/problem+json' } },
	);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(
	source: Record<string, unknown> | undefined,
	key: string,
	field: string,
	errors: FieldError[],
): string | undefined {
	const value = source?.[key];
	if (value === undefined || value === null || value === '') {
		errors.push({ field, code: 'required' });
		return undefined;
	}
	if (typeof value !== 'string') {
		errors.push({ field, code: 'invalid_format' });
		return undefined;
	}
	return value;
}

async function validateDonation(body: unknown, locale: Locale): Promise<FieldError[]> {
	if (!isRecord(body)) return [{ field: 'body', code: 'invalid_format' }];

	const errors: FieldError[] = [];
	const amount = body.amount;
	if (amount === undefined || amount === null) errors.push({ field: 'amount', code: 'required' });
	else if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1) {
		errors.push({ field: 'amount', code: 'invalid_value' });
	}

	const frequency = body.frequency;
	if (frequency === undefined || frequency === null || frequency === '') {
		errors.push({ field: 'frequency', code: 'required' });
	} else if (frequency !== 'one-time' && frequency !== 'monthly') {
		errors.push({ field: 'frequency', code: 'invalid_choice' });
	}

	const preferences = donationOptions[locale].spendingPreferences.map(({ value }) => value);
	const spendingPreference = body.spendingPreference;
	if (spendingPreference === undefined || spendingPreference === null || spendingPreference === '') {
		errors.push({ field: 'spendingPreference', code: 'required' });
	} else if (typeof spendingPreference !== 'string' || !preferences.includes(spendingPreference)) {
		errors.push({ field: 'spendingPreference', code: 'invalid_choice' });
	}

	const howHeardOptions = donationOptions[locale].howHeard.map(({ value }) => value);
	if (body.howHeard !== undefined && (typeof body.howHeard !== 'string' || !howHeardOptions.includes(body.howHeard))) {
		errors.push({ field: 'howHeard', code: 'invalid_choice' });
	}

	const contact = isRecord(body.contact) ? body.contact : undefined;
	if (!contact) errors.push({ field: 'contact', code: 'required' });
	else {
		requiredString(contact, 'firstName', 'contact.firstName', errors);
		const email = requiredString(contact, 'email', 'contact.email', errors);
		if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			errors.push({ field: 'contact.email', code: 'invalid_format' });
		}
	}

	const payment = isRecord(body.payment) ? body.payment : undefined;
	if (!payment) {
		errors.push({ field: 'payment', code: 'required' });
		return errors;
	}

	requiredString(payment, 'nameOnCard', 'payment.nameOnCard', errors);
	const cardNumber = requiredString(payment, 'cardNumber', 'payment.cardNumber', errors);
	if (cardNumber) {
		if (!/^(?:[0-9]{16}|[0-9]{4}(?: [0-9]{4}){3})$/.test(cardNumber)) {
			errors.push({ field: 'payment.cardNumber', code: 'invalid_format' });
		} else if (!['4242424242424242', '4000000000000000'].includes(cardNumber.replaceAll(' ', ''))) {
			errors.push({ field: 'payment.cardNumber', code: 'not_a_test_card' });
		}
	}

	const expiryMonth = payment.expiryMonth;
	if (expiryMonth === undefined || expiryMonth === null) {
		errors.push({ field: 'payment.expiryMonth', code: 'required' });
	} else if (typeof expiryMonth !== 'number' || !Number.isInteger(expiryMonth) || expiryMonth < 1 || expiryMonth > 12) {
		errors.push({ field: 'payment.expiryMonth', code: 'invalid_value' });
	}

	const expiryYear = payment.expiryYear;
	if (expiryYear === undefined || expiryYear === null) {
		errors.push({ field: 'payment.expiryYear', code: 'required' });
	} else if (
		typeof expiryYear !== 'number' ||
		!Number.isInteger(expiryYear) ||
		expiryYear < 1000 ||
		expiryYear > 9999
	) {
		errors.push({ field: 'payment.expiryYear', code: 'invalid_value' });
	} else if (
		typeof expiryMonth === 'number' &&
		expiryMonth >= 1 &&
		expiryMonth <= 12 &&
		(expiryYear < new Date().getFullYear() ||
			(expiryYear === new Date().getFullYear() && expiryMonth < new Date().getMonth() + 1))
	) {
		errors.push({ field: 'payment.expiryYear', code: 'expired' });
	}

	const securityCode = requiredString(payment, 'securityCode', 'payment.securityCode', errors);
	if (securityCode && !/^[0-9]{3,4}$/.test(securityCode)) {
		errors.push({ field: 'payment.securityCode', code: 'invalid_format' });
	}

	for (const optionalBoolean of ['hideName', 'emailUpdates']) {
		if (body[optionalBoolean] !== undefined && typeof body[optionalBoolean] !== 'boolean') {
			errors.push({ field: optionalBoolean, code: 'invalid_value' });
		}
	}

	return errors;
}

export const handlers = [
	http.get(/\/programs$/, ({ request }) => {
		const locale = readLocale(request);
		if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');

		const items = getPrograms(locale);
		return withLocaleVary({
			items,
			total: items.length,
			facets: {
				categories: [
					{
						value: 'community',
						label: locale === 'en' ? 'Community activities' : 'Activités communautaires',
						count: 3,
					},
				],
				audiences: [{ value: 'all-ages', label: locale === 'en' ? 'All ages' : 'Tous les âges', count: 3 }],
				days: [],
				locations: [
					{
						value: 'main-centre',
						label: locale === 'en' ? 'Trillium Community Centre' : 'Centre communautaire Trillium',
						count: 3,
					},
				],
				costs: [{ value: 'free', label: locale === 'en' ? 'Free' : 'Gratuit', count: 3 }],
				availability: [
					{
						value: 'registration-open',
						label: locale === 'en' ? 'Registration open' : 'Inscription ouverte',
						count: 3,
					},
				],
			},
		});
	}),
	http.get(/\/programs\/[^/]+$/, ({ request }) => {
		const locale = readLocale(request);
		if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');

		const slug = new URL(request.url).pathname.split('/').at(-1);
		const program = getPrograms(locale).find(({ slugs }) => slugs.en === slug || slugs.fr === slug);
		if (!program) return problemResponse(404, 'Program not found', 'No program matches the requested slug.');
		return withLocaleVary(program);
	}),
	http.get(/\/categories$/, ({ request }) => {
		const locale = readLocale(request);
		if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');
		return withLocaleVary({ items: getCategories(locale) });
	}),
	http.get(/\/locations$/, ({ request }) => {
		const locale = readLocale(request);
		if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');
		return withLocaleVary({ items: getLocations(locale) });
	}),
	http.get(/\/notices$/, ({ request }) => {
		const locale = readLocale(request);
		if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');
		return withLocaleVary({ items: getNotices(locale) });
	}),
	http.get(/\/donation-options$/, ({ request }) => {
		const locale = readLocale(request);
		if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');
		return withLocaleVary(donationOptions[locale]);
	}),
	http.post(/\/donations$/, async ({ request }) => {
		const locale = readLocale(request);
		if (!locale) {
			return HttpResponse.json(
				{
					type: 'about:blank',
					title: 'Unsupported locale',
					status: 400,
					detail: 'X-Locale must be en or fr.',
					errors: [{ field: 'X-Locale', code: 'invalid_choice' }],
				},
				{ status: 400, headers: { 'Content-Type': 'application/problem+json' } },
			);
		}

		let body: unknown;
		try {
			body = await request.json();
		} catch {
			return donationProblem([{ field: 'body', code: 'invalid_format' }], locale);
		}

		const errors = await validateDonation(body, locale);
		if (errors.length > 0) return donationProblem(errors, locale);

		const payment = isRecord(body) && isRecord(body.payment) ? body.payment : undefined;
		const cardNumber = payment?.cardNumber;
		if (typeof cardNumber === 'string' && cardNumber.replaceAll(' ', '') === '4000000000000000') {
			return donationProblem([{ field: 'payment.cardNumber', code: 'payment_declined' }], locale);
		}

		return HttpResponse.json(
			{
				confirmationNumber: 'DEMO-0001',
				date: new Date().toISOString(),
			} satisfies components['schemas']['DonationConfirmation'],
			{ status: 201 },
		);
	}),
];
