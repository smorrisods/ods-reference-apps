import type { Routes } from '@angular/router';
import { localeGuard } from './core/locale/locale.guard';
import { defaultLocale, localeMatcher } from './core/locale/locale';
import { Home } from './pages/home/home';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: defaultLocale },
	{
		matcher: localeMatcher,
		canActivate: [localeGuard],
		children: [
			{ path: '', pathMatch: 'full', component: Home, title: 'Trillium Community Centre' },
			{
				path: 'api-diagnostics',
				loadComponent: () => import('./api-diagnostics').then((module) => module.ApiDiagnostics),
				title: 'API diagnostics',
			},
		],
	},
	// Interim: the not-found page replaces this redirect when the content pages are built.
	{ path: '**', redirectTo: defaultLocale },
];
