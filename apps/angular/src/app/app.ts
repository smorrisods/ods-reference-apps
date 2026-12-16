// ODS-GAP: This angular application is a placeholder for proving the workspace setup and integration with the mock API

import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { TranslatePipe, TranslateService, provideTranslateService } from '@ngx-translate/core';
import { ComponentLibraryModule } from '@ongov/ontario-design-system-component-library-angular';
import type { components, paths } from '@ods-reference/api';
import { ApiDiagnostics } from './api-diagnostics';
import { requireAsset } from '../generated/assets';
import english from '../generated/i18n/en.json';
import french from '../generated/i18n/fr.json';

type Locale = components['parameters']['Locale'];
type Program = components['schemas']['Program'];
type Schedule = components['schemas']['Schedule'];
type Day = components['schemas']['Day'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];
type Sort = NonNullable<NonNullable<paths['/programs']['get']['parameters']['query']>['sort']>;
type Filters = { q: string; day: string; cost: string; sort: Sort };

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

@Component({
	selector: 'app-root',
	imports: [ComponentLibraryModule, ApiDiagnostics, TranslatePipe],
	providers: [provideTranslateService()],
	templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
	readonly programs = signal<Program[]>([]);
	readonly days = signal<components['schemas']['FacetOption'][]>([]);
	readonly costs = signal<components['schemas']['FacetOption'][]>([]);
	readonly search = signal('');
	readonly day = signal('');
	readonly cost = signal('');
	readonly applied = signal<Filters>({ q: '', day: '', cost: '', sort: 'recommended' });
	readonly status = signal<'loading' | 'loaded' | 'error'>('loading');
	readonly showDiagnostics = signal(false);
	readonly locale = signal<Locale>('en');
	readonly gardenImage = requireAsset('community-garden-illustration');
	private readonly translations = inject(TranslateService);
	private controller = new AbortController();

	ngOnInit() {
		this.translations.setTranslation('en', english);
		this.translations.setTranslation('fr', french);
		this.translations.use(this.locale());
		document.documentElement.lang = this.locale();
		void this.loadPrograms();
	}

	ngOnDestroy() {
		this.controller.abort();
	}

	showProgramList() {
		this.showDiagnostics.set(false);
	}

	showApiDiagnostics() {
		this.showDiagnostics.set(true);
	}

	changeLocale(event: Event) {
		const value = (event.currentTarget as HTMLSelectElement).value;
		if (value === 'en' || value === 'fr') this.changeLocaleValue(value);
	}

	changeLocaleValue(value: Locale) {
		this.translations.use(value);
		this.locale.set(value);
		document.documentElement.lang = value;
		void this.loadPrograms(value);
	}

	changeSearch(event: Event) {
		this.search.set((event.currentTarget as HTMLInputElement).value);
	}

	changeDay(event: Event) {
		this.day.set((event.currentTarget as HTMLSelectElement).value);
	}

	changeCost(event: Event) {
		this.cost.set((event.currentTarget as HTMLSelectElement).value);
	}

	changeSort(event: Event) {
		const value = (event.currentTarget as HTMLSelectElement).value;
		if (value === 'recommended' || value === 'popular') {
			const filters: Filters = { ...this.applied(), sort: value };
			this.applied.set(filters);
			void this.loadPrograms(this.locale(), filters);
		}
	}

	applyFilters() {
		const filters = { q: this.search().trim(), day: this.day(), cost: this.cost(), sort: this.applied().sort };
		this.applied.set(filters);
		void this.loadPrograms(this.locale(), filters);
	}

	clearFilters() {
		this.search.set('');
		this.day.set('');
		this.cost.set('');
		this.applyFilters();
	}

	contentAssetUrl(src: string) {
		return new URL(src.slice(1), document.baseURI).toString();
	}

	formatSchedule(schedule: Schedule) {
		const locale = this.locale();
		const timeZoneLabel = this.translations.instant('programs.scheduleTimeZone', undefined, locale);
		if (typeof timeZoneLabel !== 'string') throw new Error('Invalid schedule time zone translation.');
		return formatProgramSchedule(schedule, locale, timeZoneLabel);
	}

	async loadPrograms(requestLocale: Locale = this.locale(), filters: Filters = this.applied()) {
		this.controller.abort();
		this.controller = new AbortController();
		const signal = this.controller.signal;
		this.status.set('loading');

		try {
			const url = new URL('programs', document.baseURI);
			if (filters.q) url.searchParams.set('q', filters.q);
			if (filters.day) url.searchParams.set('day', filters.day);
			if (filters.cost) url.searchParams.set('cost', filters.cost);
			if (filters.sort !== 'recommended') url.searchParams.set('sort', filters.sort);
			const response = await fetch(url, {
				signal,
				headers: { 'X-Locale': requestLocale },
			});
			if (!response.ok) throw new Error(`Program request failed with status ${response.status}`);
			const result: ProgramsResponse = await response.json();
			if (!signal.aborted) {
				this.programs.set(result.items);
				this.days.set(result.facets.days);
				this.costs.set(result.facets.costs);
				this.status.set('loaded');
			}
		} catch {
			if (!signal.aborted) this.status.set('error');
		}
	}
}
