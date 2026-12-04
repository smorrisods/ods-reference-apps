import { HttpResponse, http } from 'msw';
import type { components } from '@ods-reference/api';

type Program = components['schemas']['Program'];

const programs: Program[] = [
	{
		id: 'sample-program',
		name: 'Sample program',
		description: 'An illustrative program offered by the community centre.',
	},
	{
		id: 'sample-program-2',
		name: 'Sample program 2',
		description: 'A second example program offered by the community centre.',
	},
	{
		id: 'sample-program-3',
		name: 'Sample program 3',
		description: 'A third example program offered by the community centre.',
	},
];

export const handlers = [http.get(/\/programs$/, () => HttpResponse.json({ programs }))];
