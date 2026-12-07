import { HttpResponse, http } from 'msw';
import type { components } from '@ods-reference/api';

type SearchResult = components['schemas']['ProgramSearchResult'];

const items: SearchResult['items'] = [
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
	{
		id: 'sample-program-2',
		name: 'Sample program 2',
		slugs: { en: 'sample-program-2', fr: 'programme-exemple-2' },
		summary: 'A second example program offered by the community centre.',
		categoryId: 'sample',
		audience: [],
		schedules: [],
		locationId: 'sample',
		availability: 'registration-open',
		cost: 0,
		details: [],
		recommendedRank: 2,
		popularRank: 2,
		featured: false,
	},
	{
		id: 'sample-program-3',
		name: 'Sample program 3',
		slugs: { en: 'sample-program-3', fr: 'programme-exemple-3' },
		summary: 'A third example program offered by the community centre.',
		categoryId: 'sample',
		audience: [],
		schedules: [],
		locationId: 'sample',
		availability: 'registration-open',
		cost: 0,
		details: [],
		recommendedRank: 3,
		popularRank: 3,
		featured: false,
	},
];

const response: SearchResult = {
	items,
	total: items.length,
	facets: { categories: [], audiences: [], days: [], locations: [], costs: [], availability: [] },
};

export const handlers = [http.get(/\/programs$/, () => HttpResponse.json(response))];
