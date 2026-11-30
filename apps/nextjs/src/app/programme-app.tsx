'use client';

import dynamic from 'next/dynamic';
import ProgrammeList from './programme-list';

const MockProgrammeApp =
	process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_ODS_DEMO === '1'
		? dynamic(() => import('./mock-programme-app'), {
				ssr: false,
				loading: () => (
					<main>
						<p role="status">Starting the mock API...</p>
					</main>
				),
			})
		: null;

export default function ProgrammeApp() {
	return MockProgrammeApp ? <MockProgrammeApp /> : <ProgrammeList />;
}
