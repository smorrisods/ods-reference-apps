import type { components, paths } from '@ods-reference/api';

type Program = components['schemas']['Program'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];

const response: ProgramsResponse = {
	programs: [
		{
			id: 'sample-programme',
			name: 'Sample programme',
			description: 'An illustrative programme offered by the community centre.',
		},
	],
};

const program: Program = response.programs[0];

void program;
