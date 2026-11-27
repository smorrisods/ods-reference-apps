import { HttpResponse, http } from 'msw';
import type { components } from '@ods-reference/api';

type Program = components['schemas']['Program'];

const programs: Program[] = [
	{
		id: 'sample-programme',
		name: 'Sample programme',
		description: 'An illustrative programme offered by the community centre.',
	},
];

export const handlers = [http.get(/\/programs$/, () => HttpResponse.json({ programs }))];
