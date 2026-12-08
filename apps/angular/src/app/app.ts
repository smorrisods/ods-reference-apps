// ODS-GAP: This angular application is a placeholder for proving the workspace setup and integration with the mock API

import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { ComponentLibraryModule } from '@ongov/ontario-design-system-component-library-angular';
import type { components, paths } from '@ods-reference/api';
import { ApiDiagnostics } from './api-diagnostics';
import sharedPageCopy from '../generated/page-copy';

type Locale = components['parameters']['Locale'];
type Program = components['schemas']['Program'];
type ProgramsResponse = paths['/programs']['get']['responses'][200]['content']['application/json'];

@Component({
	selector: 'app-root',
	imports: [ComponentLibraryModule, ApiDiagnostics],
	templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
	readonly programs = signal<Program[]>([]);
	readonly status = signal<'loading' | 'loaded' | 'error'>('loading');
	readonly showDiagnostics = signal(false);
	readonly locale = signal<Locale>('en');
	readonly pageCopy = sharedPageCopy;
	private controller = new AbortController();

	ngOnInit() {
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
		this.locale.set(value);
		document.documentElement.lang = value;
		void this.loadPrograms(value);
	}

	async loadPrograms(requestLocale: Locale = this.locale()) {
		this.controller.abort();
		this.controller = new AbortController();
		const signal = this.controller.signal;
		this.status.set('loading');

		try {
			const response = await fetch(new URL('programs', document.baseURI), {
				signal,
				headers: { 'X-Locale': requestLocale },
			});
			if (!response.ok) throw new Error(`Program request failed with status ${response.status}`);
			const result: ProgramsResponse = await response.json();
			if (!signal.aborted) {
				this.programs.set(result.items);
				this.status.set('loaded');
			}
		} catch {
			if (!signal.aborted) this.status.set('error');
		}
	}
}
