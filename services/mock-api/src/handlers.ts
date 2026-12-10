import { HttpResponse, http } from 'msw';
import type { components } from '@ods-reference/api';
import type { ContentData, ContentProgram } from './content-types.js';
import defaultContent from './generated/content.js';
import { getScheduleDays } from './schedule-days.js';

type Locale = components['parameters']['Locale'];
type Program = components['schemas']['Program'];
type FieldError = components['schemas']['FieldError'];
type Query = Record<string, string>;

const locales: Locale[] = ['en', 'fr'];
const days: components['schemas']['Day'][] = [
	'monday',
	'tuesday',
	'wednesday',
	'thursday',
	'friday',
	'saturday',
	'sunday',
];

export function createHandlers(content: ContentData) {
	function localized(value: { en: string; fr: string }, locale: Locale) {
		return value[locale];
	}

	function getPrograms(locale: Locale): Program[] {
		return content.programs.map(({ imageAssetIds: _imageAssetIds, ...program }: ContentProgram): Program => ({
			...program,
			name: localized(program.name, locale),
			summary: localized(program.summary, locale),
			schedules: program.schedules.map((schedule) => ({
				...schedule,
				description: localized(schedule.description, locale),
			})),
			details: program.details.map((detail) => ({
				heading: localized(detail.heading, locale),
				content: localized(detail.content, locale),
			})),
			featured: program.id === content.home.featuredProgramId,
		}));
	}

	function getCategories(locale: Locale): components['schemas']['Category'][] {
		const categoryIds = new Set(content.home.categoryIds);
		const ordered = [
			...content.home.categoryIds.map((id) => content.categories.find((category) => category.id === id)!),
			...content.categories.filter(({ id }) => !categoryIds.has(id)),
		];
		return ordered.map((category) => ({
			id: category.id,
			name: localized(category.name, locale),
			showOnHome: categoryIds.has(category.id),
		}));
	}

	function getLocations(locale: Locale): components['schemas']['Location'][] {
		return content.locations.map((location) => ({
			id: location.id,
			name: localized(location.name, locale),
			address: localized(location.address, locale),
			accessibility: localized(location.accessibility, locale),
		}));
	}

	function getNotices(locale: Locale): components['schemas']['Notice'][] {
		return content.notices
			.filter(({ active }) => active)
			.map((notice) => ({
				id: notice.id,
				severity: notice.severity,
				title: localized(notice.title, locale),
				content: localized(notice.content, locale),
			}));
	}

	function getDonationOptions(locale: Locale): components['schemas']['DonationOptions'] {
		return {
			amountPresets: [...content.donationOptions.amountPresets],
			frequencies: content.donationOptions.frequencies.map(({ value, label }) => ({
				value,
				label: localized(label, locale),
			})),
			spendingPreferences: content.donationOptions.spendingPreferences.map(({ value, label }) => ({
				value,
				label: localized(label, locale),
			})),
			howHeard: content.donationOptions.howHeard.map(({ value, label }) => ({
				value,
				label: localized(label, locale),
			})),
		};
	}

	function withLocaleVary(body: object) {
		return HttpResponse.json(body, { headers: { Vary: 'X-Locale' } });
	}

	function readLocale(request: Request): Locale | undefined {
		const locale = request.headers.get('X-Locale') ?? 'en';
		return locales.includes(locale as Locale) ? (locale as Locale) : undefined;
	}

	function problemResponse(status: number, title: string, detail: string) {
		return HttpResponse.json(
			{ type: 'about:blank', title, status, detail },
			{ status, headers: { 'Content-Type': 'application/problem+json', 'Vary': 'X-Locale' } },
		);
	}

	function invalidRequest(detail: string, locale: Locale) {
		return problemResponse(400, locale === 'en' ? 'Invalid request' : 'Requête non valide', detail);
	}

	function readPositiveInteger(value: string | null, fallback: number): number | undefined {
		if (value === null) return fallback;
		if (!/^[1-9]\d*$/.test(value)) return undefined;
		const number = Number(value);
		return Number.isSafeInteger(number) ? number : undefined;
	}

	function searchableText(program: Program) {
		return [program.name, program.summary, ...program.details.flatMap(({ heading, content: body }) => [heading, body])]
			.join(' ')
			.toLowerCase();
	}

	function selectedPrograms(programs: Program[], query: Query) {
		const keyword = query.q?.trim().toLowerCase();
		return programs.filter((program) => {
			if (keyword && !searchableText(program).includes(keyword)) return false;
			if (query.category && program.categoryId !== query.category) return false;
			if (query.audience && !program.audience.includes(query.audience)) return false;
			if (
				query.day &&
				!program.schedules.some((schedule) => getScheduleDays(schedule).includes(query.day as (typeof days)[number]))
			) {
				return false;
			}
			if (query.location && program.locationId !== query.location) return false;
			if (query.cost === 'free' && program.cost !== 0) return false;
			if (query.cost === 'paid' && program.cost <= 0) return false;
			if (query.availability && program.availability !== query.availability) return false;
			if (query.featured === 'true' && !program.featured) return false;
			return true;
		});
	}

	function facetOptions(
		options: { value: string; label: { en: string; fr: string } }[],
		counts: Map<string, number>,
		locale: Locale,
	) {
		return options.map(({ value, label }) => ({
			value,
			label: localized(label, locale),
			count: counts.get(value) ?? 0,
		}));
	}

	function valueCounts(values: string[][]) {
		const counts = new Map<string, number>();
		for (const uniqueValues of values.map((items) => new Set(items))) {
			for (const value of uniqueValues) counts.set(value, (counts.get(value) ?? 0) + 1);
		}
		return counts;
	}

	function getFacets(programs: Program[], locale: Locale): components['schemas']['ProgramFacets'] {
		const categoryCounts = valueCounts(programs.map(({ categoryId }) => [categoryId]));
		const audienceCounts = valueCounts(programs.map(({ audience }) => audience));
		const dayCounts = valueCounts(programs.map((program) => program.schedules.flatMap(getScheduleDays)));
		const locationCounts = valueCounts(programs.map(({ locationId }) => [locationId]));
		const costCounts = valueCounts(programs.map(({ cost }) => [cost === 0 ? 'free' : 'paid']));
		const availabilityCounts = valueCounts(programs.map(({ availability }) => [availability]));

		return {
			categories: facetOptions(
				getCategories(locale).map((category) => ({
					value: category.id,
					label: content.categories.find(({ id }) => id === category.id)!.name,
				})),
				categoryCounts,
				locale,
			),
			audiences: facetOptions(content.filters.audiences, audienceCounts, locale),
			days: facetOptions(content.filters.days, dayCounts, locale),
			locations: facetOptions(
				content.locations.map(({ id, name }) => ({ value: id, label: name })),
				locationCounts,
				locale,
			),
			costs: facetOptions(content.filters.costs, costCounts, locale),
			availability: facetOptions(content.filters.availability, availabilityCounts, locale),
		};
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
			{ status: 400, headers: { 'Content-Type': 'application/problem+json', 'Vary': 'X-Locale' } },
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

	function validateDonation(body: unknown, locale: Locale): FieldError[] {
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
		} else if (!content.donationOptions.frequencies.some(({ value }) => value === frequency)) {
			errors.push({ field: 'frequency', code: 'invalid_choice' });
		}

		const preferences = content.donationOptions.spendingPreferences.map(({ value }) => value);
		const spendingPreference = body.spendingPreference;
		if (spendingPreference === undefined || spendingPreference === null || spendingPreference === '') {
			errors.push({ field: 'spendingPreference', code: 'required' });
		} else if (typeof spendingPreference !== 'string' || !preferences.includes(spendingPreference)) {
			errors.push({ field: 'spendingPreference', code: 'invalid_choice' });
		}

		const howHeardOptions = content.donationOptions.howHeard.map(({ value }) => value);
		if (
			body.howHeard !== undefined &&
			(typeof body.howHeard !== 'string' || !howHeardOptions.includes(body.howHeard))
		) {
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
		} else if (
			typeof expiryMonth !== 'number' ||
			!Number.isInteger(expiryMonth) ||
			expiryMonth < 1 ||
			expiryMonth > 12
		) {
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

	return [
		http.get(/\/programs$/, ({ request }) => {
			const locale = readLocale(request);
			if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');
			const url = new URL(request.url);
			const query = Object.fromEntries(url.searchParams.entries());
			if (query.featured !== undefined && query.featured !== 'true') {
				return invalidRequest('featured must be true when provided.', locale);
			}
			if (query.sort !== undefined && query.sort !== 'recommended' && query.sort !== 'popular') {
				return invalidRequest('sort must be recommended or popular.', locale);
			}
			if (query.cost !== undefined && query.cost !== 'free' && query.cost !== 'paid') {
				return invalidRequest('cost must be free or paid.', locale);
			}
			if (query.day !== undefined && !days.includes(query.day as (typeof days)[number])) {
				return invalidRequest('day must be a weekday identifier.', locale);
			}
			if (
				query.availability !== undefined &&
				!content.filters.availability.some(({ value }) => value === query.availability)
			) {
				return invalidRequest('availability must be a supported value.', locale);
			}
			const page = readPositiveInteger(url.searchParams.get('page'), 1);
			const pageSize = readPositiveInteger(url.searchParams.get('pageSize'), 15);
			if (page === undefined || pageSize === undefined) {
				return invalidRequest('page and pageSize must be positive integers.', locale);
			}

			const matches = selectedPrograms(getPrograms(locale), query).sort((left, right) => {
				const leftRank = query.sort === 'popular' ? left.popularRank : left.recommendedRank;
				const rightRank = query.sort === 'popular' ? right.popularRank : right.recommendedRank;
				return leftRank - rightRank || left.id.localeCompare(right.id);
			});
			return withLocaleVary({
				items: matches.slice((page - 1) * pageSize, page * pageSize),
				total: matches.length,
				facets: getFacets(matches, locale),
			});
		}),
		http.get(/\/programs\/[^/]+$/, ({ request }) => {
			const locale = readLocale(request);
			if (!locale) return problemResponse(400, 'Unsupported locale', 'X-Locale must be en or fr.');
			const slug = new URL(request.url).pathname.split('/').at(-1);
			const program = getPrograms(locale).find(({ slugs }) => slugs.en === slug || slugs.fr === slug);
			if (!program) {
				return problemResponse(
					404,
					locale === 'en' ? 'Program not found' : 'Programme introuvable',
					locale === 'en' ? 'No program matches the requested slug.' : 'Aucun programme ne correspond au slug demandé.',
				);
			}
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
			return withLocaleVary(getDonationOptions(locale));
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

			const errors = validateDonation(body, locale);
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
}

export const handlers = createHandlers(defaultContent);
