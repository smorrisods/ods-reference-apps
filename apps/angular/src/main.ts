import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { startMocks } from './mocks/setup';

async function startApp() {
	await startMocks();
	await bootstrapApplication(App);
}

void startApp().catch((error: unknown) => {
	console.error('Unable to start the application.', error);
	const root = document.querySelector('app-root');
	if (root) {
		root.setAttribute('role', 'alert');
		root.textContent = 'Unable to start the application.';
	}
});
