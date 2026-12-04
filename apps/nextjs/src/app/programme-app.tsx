'use client';

import dynamic from 'next/dynamic';

const MockProgrammeApp = dynamic(() => import('./mock-programme-app'), {
	ssr: false,
	loading: () => (
		<main>
			<p role="status">Starting the mock API...</p>
		</main>
	),
});

export default function ProgrammeApp() {
	return <MockProgrammeApp />;
}
