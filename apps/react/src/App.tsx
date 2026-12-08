// ODS-GAP: This react application is a placeholder for proving the workspace setup and integration with the mock API

import { OntarioButton } from '@ongov/ontario-design-system-component-library-react';
import type { components, paths } from '@ods-reference/api';
import { useEffect, useRef, useState } from 'react';
import ApiDiagnostics from './ApiDiagnostics';
import pageCopy, { programAssets } from './generated/page-copy';

type Locale = components['parameters']['Locale'];
type Program = components['schemas']['Program'];
type Schedule = components['schemas']['Schedule'];
type Day = components['schemas']['Day'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];

const weekdays: Day[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

function localeTag(locale: Locale) {
	return locale === 'fr' ? 'fr-CA' : 'en-CA';
}

function formatScheduleDate(value: string, locale: Locale) {
	return new Intl.DateTimeFormat(localeTag(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(
		new Date(`${value}T00:00:00.000Z`),
	);
}

function formatScheduleTime(value: string, locale: Locale) {
	const [hour, minute] = value.split(':').map(Number);
	const time = new Date(Date.UTC(2020, 0, 1, hour, minute));
	return new Intl.DateTimeFormat(localeTag(locale), {
		hour: 'numeric',
		minute: '2-digit',
		hourCycle: locale === 'fr' ? 'h23' : 'h12',
		timeZone: 'UTC',
	}).format(time);
}

function formatProgramSchedule(schedule: Schedule, locale: Locale, timeZoneLabel: string) {
	const date =
		schedule.type === 'single-day'
			? formatScheduleDate(schedule.date, locale)
			: `${formatScheduleDate(schedule.startDate, locale)} – ${formatScheduleDate(schedule.endDate, locale)}`;
	const days =
		schedule.type === 'weekly'
			? `${new Intl.ListFormat(localeTag(locale), { style: 'long', type: 'conjunction' }).format(
					schedule.days.map((day) => {
						const date = new Date(Date.UTC(2021, 0, 4 + weekdays.indexOf(day)));
						return new Intl.DateTimeFormat(localeTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(date);
					}),
				)} · `
			: '';
	const time = schedule.endTime
		? `${formatScheduleTime(schedule.startTime, locale)}–${formatScheduleTime(schedule.endTime, locale)}`
		: formatScheduleTime(schedule.startTime, locale);
	return `${days}${date} · ${time} (${timeZoneLabel})`;
}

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
									{programAssets[program.id].map((asset) => (
										<img
											key={asset.src}
											src={`${import.meta.env.BASE_URL}${asset.src.slice(1)}`}
											alt={asset.alt[locale]}
											width="160"
											height="100"
										/>
									))}
									<h2>{program.name}</h2>
									<p>{program.summary}</p>
									{program.schedules.map((schedule, index) => (
										<p key={`${schedule.type}-${index}`}>
											{schedule.description} ·{' '}
											{formatProgramSchedule(schedule, locale, pageCopy.scheduleTimeZone[locale])}
										</p>
									))}
								</li>
							))}
						</ul>
					)}
				</>
			)}
		</main>
	);
}
