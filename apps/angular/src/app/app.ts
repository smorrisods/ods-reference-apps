// ODS-GAP: This angular application is a placeholder for proving the workspace setup and integration with the mock API

import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { ComponentLibraryModule } from '@ongov/ontario-design-system-component-library-angular';
import type { components, paths } from '@ods-reference/api';
import { ApiDiagnostics } from './api-diagnostics';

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
	private controller = new AbortController();

	ngOnInit() {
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

	async loadPrograms() {
		this.controller.abort();
		this.controller = new AbortController();
		const signal = this.controller.signal;
		this.status.set('loading');

		try {
			const response = await fetch(new URL('programs', document.baseURI), { signal });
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
