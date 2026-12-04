'use client';

import dynamic from 'next/dynamic';

const MockProgramApp = dynamic(() => import('./mock-program-app'), {
	ssr: false,
	loading: () => (
		<main>
			<p role="status">Starting the mock API...</p>
		</main>
	),
});

export default function ProgramApp() {
	return <MockProgramApp />;
}
