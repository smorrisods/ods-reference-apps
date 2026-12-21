import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { startMocks } from './mocks/setup';
import { startApp } from './start-app';

void startApp(startMocks, () => bootstrapApplication(App, appConfig)).catch((error: unknown) => {
	console.error('Unable to start the application.', error);
	const root = document.querySelector('app-root');
	if (root) {
		root.setAttribute('role', 'alert');
		root.textContent = 'Unable to start the application.';
	}
});
