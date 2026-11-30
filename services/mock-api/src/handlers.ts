import { HttpResponse, http } from 'msw';
import type { components } from '@ods-reference/api';

type Program = components['schemas']['Program'];

const programs: Program[] = [
	{
		id: 'sample-programme',
		name: 'Sample programme',
		description: 'An illustrative programme offered by the community centre.',
	},
	{
		id: 'sample-programme-2',
		name: 'Sample programme 2',
		description: 'A second example programme offered by the community centre.',
	},
	{
		id: 'sample-programme-3',
		name: 'Sample programme 3',
		description: 'A third example programme offered by the community centre.',
	},
];

export const handlers = [http.get(/\/programs$/, () => HttpResponse.json({ programs }))];
