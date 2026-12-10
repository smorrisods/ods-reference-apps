const text = (en, fr = en) => ({ en, fr });
const choice = (value, label, french = label) => ({ value, label: text(label, french) });

function program(number, date) {
	const id = number === 1 ? 'sample-program' : `sample-program-${number}`;
	return {
		id,
		name: text(
			number === 1 ? 'Sample program' : `Sample program ${number}`,
			number === 1 ? 'Programme exemple' : `Programme exemple ${number}`,
		),
		slugs: { en: id, fr: number === 1 ? 'programme-exemple' : `programme-exemple-${number}` },
		summary: text(
			number === 1 ? 'An illustrative program offered by the community centre.' : `Example program ${number}.`,
		),
		categoryId: 'community',
		audience: ['all-ages'],
		imageAssetIds: number === 1 ? ['test-image'] : [],
		schedules: [
			{ type: 'single-day', date, startTime: '09:00', timeZone: 'America/Toronto', description: text('Test schedule') },
		],
		locationId: 'main-centre',
		availability: 'registration-open',
		cost: 0,
		details: [],
		recommendedRank: number,
		popularRank: number,
	};
}

export default {
	pageCopy: {},
	home: { featuredProgramId: 'sample-program', categoryIds: ['community'] },
	assets: [{ id: 'test-image', src: '/media/test.svg', alt: text('Test image') }],
	filters: {
		audiences: [choice('all-ages', 'All ages', 'Tous les âges')],
		days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => choice(day, day)),
		costs: [choice('free', 'Free'), choice('paid', 'Paid')],
		availability: [
			choice('registration-open', 'Registration open'),
			choice('drop-in', 'Drop-in'),
			choice('waitlist', 'Waitlist'),
		],
	},
	categories: [{ id: 'community', name: text('Community activities', 'Activités communautaires') }],
	locations: [
		{
			id: 'main-centre',
			name: text('Trillium Community Centre'),
			address: text('100 Example Street, Toronto, ON'),
			accessibility: text('Step-free entrance and accessible washrooms.'),
		},
	],
	programs: [program(1, '2027-01-14'), program(2, '2027-01-13'), program(3, '2027-01-15')],
	notices: [
		{
			id: 'sample-notice',
			active: true,
			severity: 'information',
			title: text('Welcome to the community centre'),
			content: text('This is a fictional notice for the API diagnostics demo.'),
		},
	],
	donationOptions: {
		amountPresets: [10, 25, 50],
		frequencies: [choice('one-time', 'One-time'), choice('monthly', 'Monthly')],
		spendingPreferences: [choice('general', 'General')],
		howHeard: [choice('friend', 'Friend')],
	},
};
