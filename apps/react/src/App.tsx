// ODS-GAP: This react application is a placeholder for proving the workspace setup and integration with the mock API

import { OntarioButton } from '@ongov/ontario-design-system-component-library-react';
import type { components, paths } from '@ods-reference/api';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ApiDiagnostics from './ApiDiagnostics';
import { requireAsset } from './generated/assets';
import { i18n } from './i18n';

type Locale = components['parameters']['Locale'];
type Program = components['schemas']['Program'];
type Schedule = components['schemas']['Schedule'];
type Day = components['schemas']['Day'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];
type Sort = NonNullable<paths['/programs']['get']['parameters']['query']>['sort'];
type Filters = { q: string; day: string; cost: string; sort: NonNullable<Sort> };

const weekdays: Day[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const gardenImage = requireAsset('community-garden-illustration');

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
	const [days, setDays] = useState<components['schemas']['FacetOption'][]>([]);
	const [costs, setCosts] = useState<components['schemas']['FacetOption'][]>([]);
	const [search, setSearch] = useState('');
	const [day, setDay] = useState('');
	const [cost, setCost] = useState('');
	const [applied, setApplied] = useState<Filters>({ q: '', day: '', cost: '', sort: 'recommended' });
	const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
	const [showDiagnostics, setShowDiagnostics] = useState(false);
	const [locale, setLocale] = useState<Locale>('en');
	const { t } = useTranslation('translation', { i18n, lng: locale });
	const requestController = useRef<AbortController | null>(null);

	async function loadPrograms(requestLocale: Locale = locale, filters: Filters = applied) {
		requestController.current?.abort();
		const controller = new AbortController();
		requestController.current = controller;
		setStatus('loading');

		try {
			const query = new URLSearchParams();
			if (filters.q) query.set('q', filters.q);
			if (filters.day) query.set('day', filters.day);
			if (filters.cost) query.set('cost', filters.cost);
			if (filters.sort !== 'recommended') query.set('sort', filters.sort);
			const suffix = query.toString();
			const response = await fetch(`${import.meta.env.BASE_URL}programs${suffix ? `?${suffix}` : ''}`, {
				signal: controller.signal,
				headers: { 'X-Locale': requestLocale },
			});
			if (!response.ok) {
				throw new Error(`Program request failed with status ${response.status}`);
			}

			const result: ProgramsResponse = await response.json();
			if (!controller.signal.aborted) {
				setPrograms(result.items);
				setDays(result.facets.days);
				setCosts(result.facets.costs);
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

	function applyFilters(filters: Filters) {
		setApplied(filters);
		void loadPrograms(locale, filters);
	}

	return (
		<main>
			<label>
				{t('common.language')}{' '}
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
			<nav aria-label={t('common.applicationViews')} className="app-navigation">
				<button
					type="button"
					aria-current={!showDiagnostics ? 'page' : undefined}
					onClick={() => setShowDiagnostics(false)}
				>
					{t('programs.title')}
				</button>
				<button
					type="button"
					aria-current={showDiagnostics ? 'page' : undefined}
					onClick={() => setShowDiagnostics(true)}
				>
					{t('navigation.apiDiagnostics')}
				</button>
			</nav>
			{showDiagnostics ? (
				<ApiDiagnostics locale={locale} onLocaleChange={changeLocale} />
			) : (
				<>
					<h1>{t('programs.title')}</h1>
					<form
						onSubmit={(event) => {
							event.preventDefault();
							applyFilters({ q: search.trim(), day, cost, sort: applied.sort });
						}}
					>
						<label>
							{t('programs.search')}
							<input type="search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
						</label>
						<label>
							{t('programs.day')}
							<select value={day} onChange={(event) => setDay(event.currentTarget.value)}>
								<option value="">{t('programs.allDays')}</option>
								{days.map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
							</select>
						</label>
						<label>
							{t('programs.cost')}
							<select value={cost} onChange={(event) => setCost(event.currentTarget.value)}>
								<option value="">{t('programs.allCosts')}</option>
								{costs.map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
							</select>
						</label>
						<button type="submit">{t('programs.applyFilters')}</button>
						<button
							type="button"
							onClick={() => {
								setSearch('');
								setDay('');
								setCost('');
								applyFilters({ q: '', day: '', cost: '', sort: applied.sort });
							}}
						>
							{t('programs.clearFilters')}
						</button>
					</form>
					<label>
						{t('programs.sort')}
						<select
							value={applied.sort}
							onChange={(event) => {
								const value = event.currentTarget.value;
								if (value === 'recommended' || value === 'popular') applyFilters({ ...applied, sort: value });
							}}
						>
							<option value="recommended">{t('programs.sortRecommended')}</option>
							<option value="popular">{t('programs.sortPopular')}</option>
						</select>
					</label>
					<OntarioButton type="primary" onClick={() => void loadPrograms(locale)}>
						{t('programs.refresh')}
					</OntarioButton>

					{status === 'loading' && <p role="status">{t('programs.loading')}</p>}
					{status === 'error' && <p role="alert">{t('programs.loadError')}</p>}
					{status === 'loaded' && programs.length === 0 && (
						<p>{t(applied.q || applied.day || applied.cost ? 'programs.noMatches' : 'programs.empty')}</p>
					)}
					{status === 'loaded' && programs.length > 0 && (
						<ul aria-label={t('programs.available')}>
							{programs.map((program) => (
								<li key={program.id}>
									{program.id === 'sample-program' && (
										<img
											src={`${import.meta.env.BASE_URL}${gardenImage.src.slice(1)}`}
											alt={gardenImage.alt[locale]}
											width="160"
											height="100"
										/>
									)}
									<h2>{program.name}</h2>
									<p>{program.summary}</p>
									{program.schedules.map((schedule, index) => (
										<p key={`${schedule.type}-${index}`}>
											{schedule.description} · {formatProgramSchedule(schedule, locale, t('programs.scheduleTimeZone'))}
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
