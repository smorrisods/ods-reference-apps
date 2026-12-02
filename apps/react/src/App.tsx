// ODS-GAP: This react application is a placeholder for proving the workspace setup and integration with the mock API

import { OntarioButton } from '@ongov/ontario-design-system-component-library-react';
import type { components, paths } from '@ods-reference/api';
import { useEffect, useState } from 'react';

type Program = components['schemas']['Program'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];

export default function App() {
	const [programs, setPrograms] = useState<Program[]>([]);
	const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

	async function loadPrograms(signal?: AbortSignal) {
		setStatus('loading');

		try {
			const response = await fetch(`${import.meta.env.BASE_URL}programs`, { signal });
			if (!response.ok) {
				throw new Error(`Program request failed with status ${response.status}`);
			}

			const result: ProgramsResponse = await response.json();
			if (!signal?.aborted) {
				setPrograms(result.programs);
				setStatus('loaded');
			}
		} catch {
			if (!signal?.aborted) {
				setStatus('error');
			}
		}
	}

	useEffect(() => {
		const controller = new AbortController();
		void loadPrograms(controller.signal);

		return () => controller.abort();
	}, []);

	return (
		<main>
			<h1>Community programmes</h1>
			<OntarioButton type="primary" onClick={() => void loadPrograms()}>
				Refresh programmes
			</OntarioButton>

			{status === 'loading' && <p role="status">Loading programmes...</p>}
			{status === 'error' && <p role="alert">Unable to load programmes. Try again.</p>}
			{status === 'loaded' && programs.length === 0 && <p>No programmes are available right now.</p>}
			{status === 'loaded' && programs.length > 0 && (
				<ul aria-label="Available programmes">
					{programs.map((program) => (
						<li key={program.id}>
							<h2>{program.name}</h2>
							<p>{program.description}</p>
						</li>
					))}
				</ul>
			)}
		</main>
	);
}
