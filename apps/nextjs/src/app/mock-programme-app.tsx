'use client';

import { useEffect, useState } from 'react';
import ProgrammeList from './programme-list';

export default function MockProgrammeApp() {
	const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

	useEffect(() => {
		let active = true;
		import('../mocks/browser')
			.then(({ registerMockWorker }) => registerMockWorker())
			.then(() => {
				if (active) setStatus('ready');
			})
			.catch((error: unknown) => {
				console.error('Unable to start the mock API worker.', error);
				if (active) setStatus('error');
			});
		return () => {
			active = false;
		};
	}, []);

	if (status === 'loading') {
		return (
			<main>
				<p role="status">Starting the mock API...</p>
			</main>
		);
	}
	if (status === 'error') {
		return (
			<main>
				<p role="alert">Unable to start the mock API.</p>
			</main>
		);
	}
	return <ProgrammeList />;
}
