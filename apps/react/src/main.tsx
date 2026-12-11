import '@ongov/ontario-design-system-component-library-react/theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './app.css';
import { registerMockWorker } from './mocks/browser';
import { i18nReady } from './i18n';

async function startApp() {
	await registerMockWorker();
	await i18nReady;

	const rootElement = document.getElementById('root');
	if (!rootElement) {
		throw new Error('The application root element is missing.');
	}

	createRoot(rootElement).render(
		<StrictMode>
			<App />
		</StrictMode>,
	);
}

void startApp().catch((error: unknown) => {
	console.error('Unable to start the application.', error);
	const root = document.getElementById('root');
	if (root) {
		root.setAttribute('role', 'alert');
		root.textContent = 'Unable to start the application.';
	}
});
