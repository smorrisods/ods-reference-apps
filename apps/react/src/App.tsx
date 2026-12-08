// ODS-GAP: This react application is a placeholder for proving the workspace setup and integration with the mock API

import { OntarioButton } from '@ongov/ontario-design-system-component-library-react';
import type { components, paths } from '@ods-reference/api';
import { useEffect, useRef, useState } from 'react';
import ApiDiagnostics from './ApiDiagnostics';
import pageCopy from './generated/page-copy';

type Locale = components['parameters']['Locale'];
type Program = components['schemas']['Program'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];

export default function App() {
	const [programs, setPrograms] = useState<Program[]>([]);
	const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
	const [showDiagnostics, setShowDiagnostics] = useState(false);
	const [locale, setLocale] = useState<Locale>('en');
	const requestController = useRef<AbortController | null>(null);

	async function loadPrograms(requestLocale: Locale = locale) {
		requestController.current?.abort();
		const controller = new AbortController();
		requestController.current = controller;
		setStatus('loading');

		try {
			const response = await fetch(`${import.meta.env.BASE_URL}programs`, {
				signal: controller.signal,
				headers: { 'X-Locale': requestLocale },
			});
			if (!response.ok) {
				throw new Error(`Program request failed with status ${response.status}`);
			}

			const result: ProgramsResponse = await response.json();
			if (!controller.signal.aborted) {
				setPrograms(result.items);
				setStatus('loaded');
			}
		} catch {
			if (!controller.signal.aborted) {
				setStatus('error');
			}
		}
	}

	useEffect(() => {
		void loadPrograms('en');
		return () => requestController.current?.abort();
	}, []);

	useEffect(() => {
		document.documentElement.lang = locale;
	}, [locale]);

	function changeLocale(value: Locale) {
		setLocale(value);
		void loadPrograms(value);
	}

	return (
		<main>
			<label>
				{pageCopy.languageLabel[locale]}{' '}
				<select
					value={locale}
					onChange={(event) => {
						if (event.currentTarget.value === 'en' || event.currentTarget.value === 'fr') {
							changeLocale(event.currentTarget.value);
						}
					}}
				>
					<option value="en">English</option>
					<option value="fr">Français</option>
				</select>
			</label>
			<nav aria-label={pageCopy.applicationViews[locale]} className="app-navigation">
				<button
					type="button"
					aria-current={!showDiagnostics ? 'page' : undefined}
					onClick={() => setShowDiagnostics(false)}
				>
					{pageCopy.programTitle[locale]}
				</button>
				<button
					type="button"
					aria-current={showDiagnostics ? 'page' : undefined}
					onClick={() => setShowDiagnostics(true)}
				>
					{pageCopy.apiDiagnostics[locale]}
				</button>
			</nav>
			{showDiagnostics ? (
				<ApiDiagnostics locale={locale} onLocaleChange={changeLocale} />
			) : (
				<>
					<h1>{pageCopy.programTitle[locale]}</h1>
					<OntarioButton type="primary" onClick={() => void loadPrograms(locale)}>
						{pageCopy.refreshPrograms[locale]}
					</OntarioButton>

					{status === 'loading' && <p role="status">{pageCopy.loadingPrograms[locale]}</p>}
					{status === 'error' && <p role="alert">{pageCopy.loadError[locale]}</p>}
					{status === 'loaded' && programs.length === 0 && <p>{pageCopy.emptyPrograms[locale]}</p>}
					{status === 'loaded' && programs.length > 0 && (
						<ul aria-label={pageCopy.availablePrograms[locale]}>
							{programs.map((program) => (
								<li key={program.id}>
									<h2>{program.name}</h2>
									<p>{program.summary}</p>
								</li>
							))}
						</ul>
					)}
				</>
			)}
		</main>
	);
}
