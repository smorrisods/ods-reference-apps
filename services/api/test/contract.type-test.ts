import type { components, paths } from '@ods-reference/api';
import { createApiClient } from '../dist/client.js';

type Program = components['schemas']['Program'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];

const response: ProgramsResponse = {
	items: [
		{
			id: 'sample-program',
			name: 'Sample program',
			slugs: { en: 'sample-program', fr: 'programme-exemple' },
			summary: 'An illustrative program offered by the community centre.',
			categoryId: 'sample',
			audience: [],
			schedules: [],
			locationId: 'sample',
			availability: 'registration-open',
			cost: 0,
			details: [],
			recommendedRank: 1,
			popularRank: 1,
			featured: true,
		},
	],
	total: 1,
	facets: { categories: [], audiences: [], days: [], locations: [], costs: [], availability: [] },
};

const program: Program = response.items[0];
const singleDaySchedule: components['schemas']['Schedule'] = {
	type: 'single-day',
	date: '2027-01-15',
	startTime: '09:00',
	timeZone: 'America/Toronto',
	description: 'One day',
};
const weeklySchedule: components['schemas']['Schedule'] = {
	type: 'weekly',
	days: ['monday', 'wednesday'],
	startDate: '2027-01-11',
	endDate: '2027-03-31',
	startTime: '09:00',
	endTime: '10:00',
	timeZone: 'America/Toronto',
	description: 'Weekly',
};
const invalidTimeZoneSchedule: components['schemas']['Schedule'] = {
	type: 'single-day',
	date: '2027-01-15',
	startTime: '09:00',
	// @ts-expect-error Schedules use the configured America/Toronto timezone.
	timeZone: 'UTC',
	description: 'Invalid timezone',
};
const client = createApiClient({ baseUrl: 'https://example.test/api' });
void client.GET('/programs', { params: { query: { page: 1 }, header: { 'X-Locale': 'fr' } } });
// @ts-expect-error Unsupported locales are not accepted by the contract.
void client.GET('/programs', { params: { header: { 'X-Locale': 'es' } } });
// @ts-expect-error Locale is not selected through the query.
void client.GET('/programs', { params: { query: { locale: 'fr' } } });
// @ts-expect-error The configured locale is restricted to English or French.
createApiClient({ locale: 'es' });
// @ts-expect-error The API does not expose a registration endpoint.
void client.GET('/registration');

void client.POST('/donations', {
	body: {
		amount: 25,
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
// @ts-expect-error Donation requests require payment and contact information.
void client.POST('/donations', { body: { amount: 25, frequency: 'monthly', spendingPreference: 'general' } });

void program;
void singleDaySchedule;
void weeklySchedule;
void invalidTimeZoneSchedule;
